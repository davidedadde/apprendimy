import type {
  PlanLesson,
  PlanVariant,
  StudyLanguage,
  StudyLevel,
} from "@apprendimy/study-planner";
import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { generateWithFallback } from "@/lib/ai/prompts";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { planCandidates, studySessions } from "@/lib/db/schema";
import { rateLimit } from "@/lib/rate-limit";
import { studyPlanner } from "@/lib/study-planner";
import { cleanCourseTitle, guessAuthor } from "@/lib/titles";
import type { LessonDraft } from "@/lib/types";

/** Names stored in the database and shown in the interface. */
const VARIANT_NAMES: Record<PlanVariant, string> = {
  quick: "veloce",
  balanced: "bilanciato",
  deep: "approfondito",
};

const LEVELS: Record<string, StudyLevel> = {
  principiante: "beginner",
  intermedio: "intermediate",
  avanzato: "advanced",
};

export async function POST(req: Request) {
  const user = await requireUser();
  if (!user) {
    return NextResponse.json({ error: "Non autenticato" }, { status: 401 });
  }

  const limited = rateLimit(`plans:${user.id}`, 10);
  if (!limited.ok) {
    return NextResponse.json(
      { error: "Troppe generazioni. Riprova tra poco." },
      { status: 429 }
    );
  }

  const { sessionId } = (await req.json()) as { sessionId: string };
  if (!sessionId) {
    return NextResponse.json({ error: "sessionId mancante" }, { status: 400 });
  }

  const [session] = await db
    .select()
    .from(studySessions)
    .where(
      and(eq(studySessions.id, sessionId), eq(studySessions.userId, user.id))
    )
    .limit(1);

  if (!session) {
    return NextResponse.json({ error: "Sessione non trovata" }, { status: 404 });
  }

  const intakeText = JSON.stringify(session.intake, null, 2);

  const planner = studyPlanner(async (input) => {
    const { text } = await generateWithFallback(user.id, input);
    return text;
  });
  const { plans, research } = await planner.createPlans({
    topic: session.prompt,
    language: detectLanguageFromIntake(intakeText),
    level: extractLevel(intakeText),
    hoursPerWeek: extractHours(intakeText),
    preferredTeacher: extractTeacherPreference(intakeText),
    notes: intakeText,
  });

  await db.delete(planCandidates).where(eq(planCandidates.sessionId, sessionId));

  await db.insert(planCandidates).values(
    plans.map((plan, i) => {
      const variant = VARIANT_NAMES[plan.variant];
      return {
        sessionId,
        userId: user.id,
        variant,
        title: cleanCourseTitle(plan.title, variant),
        summary: plan.summary,
        estimatedHours: String(plan.estimatedHours),
        modules: plan.modules.map((m) => ({
          title: m.title,
          description: m.description,
          estimated_hours: m.estimatedHours,
        })),
        lessonsDraft: plan.lessons.map(toLessonDraft),
        sortOrder: i,
      };
    })
  );

  await db
    .update(studySessions)
    .set({ status: "plans_ready", updatedAt: new Date() })
    .where(
      and(eq(studySessions.id, sessionId), eq(studySessions.userId, user.id))
    );

  return NextResponse.json({
    ok: true,
    count: plans.length,
    strategy: research.strategy,
    topicCore: research.topicCore,
  });
}

function toLessonDraft(lesson: PlanLesson): LessonDraft {
  const draft: LessonDraft = {
    title: lesson.title,
    type: lesson.type,
    author: lesson.author,
    youtube_id: lesson.youtubeId,
    source_url: lesson.sourceUrl,
    duration_seconds: lesson.durationSeconds,
    description: lesson.description,
    why: lesson.why,
  };
  const missingVideo = lesson.type === "video" && !lesson.youtubeId;
  return { ...draft, author: missingVideo ? "Da assegnare" : guessAuthor(draft) };
}

/** Prefer explicit `lingua:` from structured intake; never confuse media "mix". */
function detectLanguageFromIntake(intakeText: string): StudyLanguage {
  const t = intakeText.toLowerCase();

  const explicit = t.match(
    /lingua:\s*(it|en|mix|italiano|inglese)\b|"language"\s*:\s*"(it|en|mix)"/
  );
  if (explicit) {
    const v = (explicit[1] || explicit[2] || "").toLowerCase();
    if (v === "en" || v === "inglese") return "en";
    if (v === "mix") return "mix";
    return "it";
  }

  if (/\b(in inglese|contenuti in inglese|english only)\b/.test(t)) return "en";
  if (/\b(in italiano|contenuti in italiano)\b/.test(t)) return "it";
  if (/\b(entrambe|bilingue|bilingu)\b/.test(t)) return "mix";

  return "it";
}

function extractTeacherPreference(intakeText: string): string {
  const m =
    intakeText.match(/preferenza_insegnante:\s*([^\n\\"]+)/i) ||
    intakeText.match(/Preferisco:\s*([^"\\]+)/i);
  if (!m?.[1]) return "";
  const raw = m[1].trim();
  if (!raw || /^nessuna/i.test(raw) || /scegli i migliori/i.test(raw)) {
    return "";
  }
  return raw.slice(0, 120);
}

function extractLevel(intakeText: string): StudyLevel | undefined {
  const m = intakeText.match(/livello:\s*(principiante|intermedio|avanzato)/i);
  return m ? LEVELS[m[1].toLowerCase()] : undefined;
}

function extractHours(intakeText: string): number | undefined {
  const m = intakeText.match(/ore\/settimana:\s*(\d+)/i);
  if (!m) return undefined;
  const n = Number(m[1]);
  return Number.isFinite(n) ? n : undefined;
}
