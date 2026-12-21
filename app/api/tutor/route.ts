import { and, eq, inArray } from "drizzle-orm";
import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { generateWithFallback } from "@/lib/ai/prompts";
import { db } from "@/lib/db";
import { tutorAttachments, tutorMessages, tutorThreads } from "@/lib/db/schema";
import { rateLimit } from "@/lib/rate-limit";
import { studyPlanner } from "@/lib/study-planner";
import {
  formatAttachmentsForPrompt,
  TUTOR_ATTACH_MAX_PER_MESSAGE,
} from "@/lib/tutor-attachments";
import {
  formatTutorStudyContextPrompt,
  loadTutorStudyContext,
  type TutorPageSurface,
} from "@/lib/tutor-study-context";
import {
  formatTutorAppPagePrompt,
  resolveTutorPageSnapshot,
} from "@/lib/tutor-page-context";

export async function POST(req: Request) {
  const user = await requireUser();
  if (!user) {
    return NextResponse.json({ error: "Non autenticato" }, { status: 401 });
  }

  const limited = rateLimit(`tutor:${user.id}`, 40);
  if (!limited.ok) {
    return NextResponse.json({ error: "Rate limit" }, { status: 429 });
  }

  const body = (await req.json()) as {
    messages: { role: "user" | "assistant"; content: string }[];
    threadId?: string | null;
    enrollmentId?: string | null;
    lessonId?: string | null;
    surface?: TutorPageSurface | null;
    pathname?: string | null;
    tab?: string | null;
    attachmentIds?: string[] | null;
  };

  const study = await loadTutorStudyContext(user.id, {
    enrollmentId: body.enrollmentId,
    lessonId: body.lessonId,
    surface: body.surface || undefined,
  });

  const page = resolveTutorPageSnapshot(
    body.pathname || "/",
    body.tab ? new URLSearchParams({ tab: body.tab }) : null
  );

  const attachmentIds = Array.from(
    new Set((body.attachmentIds || []).filter(Boolean))
  ).slice(0, TUTOR_ATTACH_MAX_PER_MESSAGE);

  let attachmentBlock = "";
  if (attachmentIds.length) {
    const files = await db
      .select({
        fileName: tutorAttachments.fileName,
        mimeType: tutorAttachments.mimeType,
        textContent: tutorAttachments.textContent,
      })
      .from(tutorAttachments)
      .where(
        and(
          eq(tutorAttachments.userId, user.id),
          inArray(tutorAttachments.id, attachmentIds)
        )
      );
    attachmentBlock = formatAttachmentsForPrompt(files);
  }

  let threadId = body.threadId || null;
  const lastUser = [...(body.messages || [])]
    .reverse()
    .find((m) => m.role === "user");

  if (!threadId) {
    const title = lastUser
      ? lastUser.content.slice(0, 48).trim() || "Nuova chat"
      : study.lessonTitle || study.courseTitle || "Nuova chat";
    const [thread] = await db
      .insert(tutorThreads)
      .values({
        userId: user.id,
        enrollmentId: study.enrollmentId || null,
        lessonId: study.lessonId || null,
        title,
      })
      .returning({ id: tutorThreads.id });
    threadId = thread.id;
  } else if (lastUser) {
    const [existing] = await db
      .select({ title: tutorThreads.title, userId: tutorThreads.userId })
      .from(tutorThreads)
      .where(eq(tutorThreads.id, threadId))
      .limit(1);
    if (
      existing?.userId === user.id &&
      (!existing.title ||
        existing.title === "Tutor" ||
        existing.title === "Nuova chat")
    ) {
      await db
        .update(tutorThreads)
        .set({ title: lastUser.content.slice(0, 48).trim() || "Nuova chat" })
        .where(eq(tutorThreads.id, threadId));
    }
  }

  let videoHint = "";
  if (lastUser && /trova (un )?video|video su|youtube/i.test(lastUser.content)) {
    const query = [study.lessonTitle, study.courseTitle, lastUser.content]
      .filter(Boolean)
      .join(" ");
    const hits = await studyPlanner().searchVideos(query, "mix");
    videoHint = `\nVideo suggeriti (gratuiti):\n${hits
      .slice(0, 3)
      .map((h) => `- ${h.title}: ${h.url}`)
      .join("\n")}`;
  }

  const studyBlock = formatTutorStudyContextPrompt(study);
  const pageBlock = formatTutorAppPagePrompt(page);

  let reply = "";
  let modelUsed: string | null = null;
  let failedOver = false;
  try {
    const generated = await generateWithFallback(
      user.id,
      {
        system: `Sei il tutor PRO di Apprendimy. Aiuti lo studio e l'uso dell'app in italiano: tono diretto, preciso, da coach.
Funzioni ovunque: lezioni, corsi, impostazioni, storage, dispensa, esplora.
Quando l'utente è su una schermata dell'app, usa il CONTESTO PAGINA e guida passo-passo sui campi UI reali — non inventare menu.
Se l'utente chiede un video, usa i suggerimenti forniti (già filtrati gratis) e proponi link YouTube pubblici.
Preferisci esempi concreti e mini-check di comprensione.
Se ci sono allegati (PDF/testo), usali come fonte primaria — soprattutto per esercizi di matematica, fisica, ecc.
Non inventare corsi a pagamento.
${pageBlock}${studyBlock}${attachmentBlock}${videoHint}`,
        messages: body.messages.map((m) => ({
          role: m.role,
          content: m.content,
        })),
      }
    );
    reply = String(generated.text ?? "").trim();
    if (!reply) {
      reply =
        "Non sono riuscito a generare una risposta utile. Riprova tra poco.";
    }
    modelUsed = generated.modelId;
    failedOver = Boolean(generated.failedOver);
  } catch (e) {
    console.error("[tutor]", e);
    const msg = e instanceof Error ? e.message : String(e);
    if (/quota|rate.?limit|429|resource.?exhausted|exceeded your current|limiti esauriti/i.test(msg)) {
      reply =
        "Il piano gratuito AI ha esaurito la quota per ora. Riprova tra un minuto.";
    } else {
      reply = videoHint
        ? `Ecco alcuni video gratuiti che potrebbero aiutarti:${videoHint}`
        : "Al momento il tutor AI non risponde. Riprova tra poco.";
    }
  }

  if (threadId && lastUser) {
    try {
      const userContent =
        attachmentIds.length > 0
          ? `${lastUser.content || ""}\n\n[Allegati: ${attachmentIds.length}]`.trim()
          : lastUser.content || "";
      await db.insert(tutorMessages).values([
        {
          threadId,
          userId: user.id,
          role: "user",
          content: userContent,
        },
        {
          threadId,
          userId: user.id,
          role: "assistant",
          content: reply || "(nessuna risposta)",
        },
      ]);
    } catch (e) {
      console.error("[tutor] persist failed:", e);
    }
  }

  return NextResponse.json({
    reply,
    threadId,
    model: modelUsed,
    failedOver,
    context: {
      enrollmentId: study.enrollmentId,
      lessonId: study.lessonId,
      label: study.label || page.label,
      courseTitle: study.courseTitle,
      lessonTitle: study.lessonTitle,
      pageTitle: page.title,
      surface: page.surface,
    },
  });
}
