import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { generateWithFallback, PLANS_SYSTEM } from "@/lib/ai/prompts";
import {
  detectLanguageFromIntake,
  gatherResearch,
  type ResearchBundle,
  type SearchHit,
} from "@/lib/ai/research";
import { db } from "@/lib/db";
import { planCandidates, studySessions } from "@/lib/db/schema";
import { rateLimit } from "@/lib/rate-limit";
import { cleanCourseTitle, guessAuthor } from "@/lib/titles";
import type { LessonDraft, PlanModule } from "@/lib/types";

type GeneratedPlan = {
  variant: "veloce" | "bilanciato" | "approfondito";
  title: string;
  summary: string;
  estimated_hours: number;
  modules: PlanModule[];
  lessons_draft: LessonDraft[];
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

  const topic = session.prompt;
  const intakeText = JSON.stringify(session.intake, null, 2);
  const lang = detectLanguageFromIntake(intakeText);
  const research = await gatherResearch(topic, lang);

  const researchContext = serializeResearch(research);

  let plans: GeneratedPlan[] = [];

  try {
    const { text } = await generateWithFallback(user.id, {
      system: PLANS_SYSTEM,
      prompt: `Argomento utente: ${topic}
Argomento normalizzato (USA QUESTO): ${research.topicCore}
Token argomento: ${research.topicTokens.join(", ") || "(nessuno)"}
Lingua richiesta (VINCOLANTE): ${lang}
Strategia ricerca: ${research.strategy}
${lang === "it" ? "Preferisci risorse italiane; non inventare video in altra lingua." : lang === "en" ? "Preferisci risorse inglesi." : "Bilancia italiano e inglese."}

REGOLA ASSOLUTA: ogni lezione deve riguardare SOLO “${research.topicCore}”. Vietato inserire JavaScript, Python o altri argomenti se non sono l'argomento richiesto.

Intake:
${intakeText}

Risorse (usa youtube_id / episodi playlist reali; se playlist presente, RISPETTA L'ORDINE degli episodi):
${researchContext}`,
    });

    const parsed = JSON.parse(extractJson(text)) as { plans: GeneratedPlan[] };
    plans = normalizePlans(parsed.plans, research);
  } catch {
    plans = fallbackPlans(research);
  }

  await db.delete(planCandidates).where(eq(planCandidates.sessionId, sessionId));

  await db.insert(planCandidates).values(
    plans.map((p, i) => ({
      sessionId,
      userId: user.id,
      variant: p.variant,
      title: cleanCourseTitle(p.title, p.variant),
      summary: p.summary,
      estimatedHours: String(p.estimated_hours),
      modules: p.modules,
      lessonsDraft: (p.lessons_draft || []).map((l) => ({
        ...l,
        author: guessAuthor(l),
      })),
      sortOrder: i,
    }))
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

function serializeResearch(research: ResearchBundle) {
  return JSON.stringify(
    {
      topicCore: research.topicCore,
      topicTokens: research.topicTokens,
      language: research.language,
      strategy: research.strategy,
      playlists: research.playlists.map((p) => ({
        playlistId: p.playlistId,
        title: p.title,
        url: p.url,
        channelTitle: p.channelTitle,
        score: p.score,
        topicRelevance: p.topicRelevance,
        languageHint: p.languageHint,
        episodes: p.episodes.map((e) => ({
          position: e.position,
          title: e.title,
          youtubeId: e.youtubeId,
          url: e.url,
          durationSeconds: e.durationSeconds,
          languageHint: e.languageHint,
        })),
      })),
      youtube: research.videos.map((h) => ({
        title: h.title,
        url: h.url,
        youtubeId: h.youtubeId,
        score: h.score,
        topicRelevance: h.topicRelevance,
        languageHint: h.languageHint,
        defaultAudioLanguage: h.defaultAudioLanguage,
        durationSeconds: h.durationSeconds,
        playlistId: h.playlistId,
        playlistPosition: h.playlistPosition,
        channelTitle: h.channelTitle,
      })),
      web: research.web.map((h) => ({
        title: h.title,
        url: h.url,
        score: h.score,
        topicRelevance: h.topicRelevance,
        languageHint: h.languageHint,
      })),
    },
    null,
    2
  );
}

function extractJson(text: string) {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start >= 0 && end > start) return text.slice(start, end + 1);
  return text;
}

function normalizePlans(
  plans: GeneratedPlan[],
  research: ResearchBundle
): GeneratedPlan[] {
  const variants: GeneratedPlan["variant"][] = [
    "veloce",
    "bilanciato",
    "approfondito",
  ];
  const orderedVideos = orderedVideoPool(research);

  return variants.map((variant, i) => {
    const found = plans.find((p) => p.variant === variant) || plans[i];
    if (!found) return fallbackPlans(research)[i];

    const used = new Set<string>();
    const lessons = (found.lessons_draft || []).map((l) => {
      if (l.type !== "video") return l;

      // Keep AI-chosen id only if it exists in our research pool (topic-safe)
      if (l.youtube_id && orderedVideos.some((v) => v.youtubeId === l.youtube_id)) {
        used.add(l.youtube_id);
        return l;
      }

      const next = orderedVideos.find(
        (v) => v.youtubeId && !used.has(v.youtubeId)
      );
      if (!next?.youtubeId) {
        return { ...l, youtube_id: undefined, source_url: undefined };
      }
      used.add(next.youtubeId);
      return {
        ...l,
        title: l.title || next.title,
        youtube_id: next.youtubeId,
        source_url: next.url,
        duration_seconds: next.durationSeconds ?? l.duration_seconds,
        author: l.author || next.channelTitle || "YouTube",
      };
    });

    return { ...found, variant, lessons_draft: lessons };
  });
}

function orderedVideoPool(research: ResearchBundle): SearchHit[] {
  const best = research.playlists[0];
  if (
    (research.strategy === "playlist" || research.strategy === "mixed") &&
    best?.episodes?.length
  ) {
    return best.episodes.map((ep) => ({
      title: ep.title,
      url: ep.url,
      snippet: "",
      source: "youtube" as const,
      youtubeId: ep.youtubeId,
      durationSeconds: ep.durationSeconds,
      channelTitle: ep.channelTitle || best.channelTitle,
      playlistId: best.playlistId,
      playlistPosition: ep.position,
    }));
  }
  return research.videos;
}

function fallbackPlans(research: ResearchBundle): GeneratedPlan[] {
  const topic = research.topicCore;
  const pool = orderedVideoPool(research);
  const web = research.web;
  const fromPlaylist = Boolean(research.playlists[0]?.episodes?.length);
  const playlistTitle = research.playlists[0]?.title;

  const videoLessons = (count: number): LessonDraft[] => {
    const out: LessonDraft[] = [];
    const take = Math.min(count, Math.max(pool.length, 0));

    for (let i = 0; i < take; i++) {
      const hit = pool[i];
      out.push({
        title: hit.title || `Lezione ${i + 1}: ${topic}`,
        type: "video",
        author: hit.channelTitle || "YouTube",
        youtube_id: hit.youtubeId,
        source_url: hit.url,
        duration_seconds: hit.durationSeconds,
        description: fromPlaylist
          ? `Episodio ${i + 1} della playlist “${playlistTitle}”`
          : `Video gratuito su ${topic}`,
        why: fromPlaylist
          ? "Ordine didattico della playlist selezionata"
          : "Video selezionato dalla ricerca sull'argomento",
      });
    }

    // If no videos found, still create structural placeholders without fake IDs
    if (!out.length) {
      for (let i = 0; i < Math.min(count, 4); i++) {
        out.push({
          title: `${topic} — parte ${i + 1}`,
          type: "video",
          author: "Da assegnare",
          description: `Cercare un video gratis su: ${topic}`,
          why: "Nessun video verificato trovato automaticamente",
        });
      }
    }

    if (web[0]) {
      out.splice(Math.min(2, out.length), 0, {
        title: web[0].title,
        type: "doc",
        author: guessAuthor({
          type: "doc",
          source_url: web[0].url,
          title: web[0].title,
        }),
        source_url: web[0].url,
        description: "Documentazione / articolo gratuito",
        why: "Lettura di supporto sull'argomento",
      });
    }

    out.push({
      title: `Quiz: ${topic}`,
      type: "quiz",
      author: "Apprendimy",
      description: "Verifica quanto hai appreso",
      why: "Checkpoint di apprendimento",
    });
    return out;
  };

  const summaryPlaylist = fromPlaylist
    ? `Basato sulla playlist “${playlistTitle}”, con episodi in ordine.`
    : `Risorse gratuite selezionate su ${topic}.`;

  return [
    {
      variant: "veloce",
      title: cleanCourseTitle(topic, "veloce"),
      summary: `Essenziale su ${topic}. ${summaryPlaylist}`,
      estimated_hours: 8,
      modules: [
        { title: "Fondamenta", description: `Basi di ${topic}`, estimated_hours: 4 },
        { title: "Pratica", description: "Esercizi mirati", estimated_hours: 4 },
      ],
      lessons_draft: videoLessons(5),
    },
    {
      variant: "bilanciato",
      title: cleanCourseTitle(topic, "bilanciato"),
      summary: `Percorso equilibrato su ${topic}. ${summaryPlaylist}`,
      estimated_hours: 20,
      modules: [
        { title: "Basi", description: "Setup e concetti", estimated_hours: 6 },
        {
          title: "Approfondimento",
          description: "Pattern e pratica",
          estimated_hours: 8,
        },
        { title: "Progetto", description: "Metti in pratica", estimated_hours: 6 },
      ],
      lessons_draft: videoLessons(8),
    },
    {
      variant: "approfondito",
      title: cleanCourseTitle(topic, "approfondito"),
      summary: `Copertura ampia di ${topic}. ${summaryPlaylist}`,
      estimated_hours: 40,
      modules: [
        {
          title: "Fondamenta complete",
          description: "Dal zero in profondità",
          estimated_hours: 12,
        },
        { title: "Intermedio", description: "Casi reali", estimated_hours: 14 },
        {
          title: "Avanzato",
          description: "Mastery",
          estimated_hours: 14,
        },
      ],
      lessons_draft: videoLessons(12),
    },
  ];
}
