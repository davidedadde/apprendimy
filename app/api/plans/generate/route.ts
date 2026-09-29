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

type PlanVariant = "veloce" | "bilanciato" | "approfondito";

type GeneratedPlan = {
  variant: PlanVariant;
  title: string;
  summary: string;
  estimated_hours: number;
  modules: PlanModule[];
  lessons_draft: LessonDraft[];
};

const VARIANT_TARGETS: Record<
  PlanVariant,
  { lessons: number; hours: number; label: string }
> = {
  veloce: { lessons: 5, hours: 8, label: "essenziale" },
  bilanciato: { lessons: 8, hours: 20, label: "equilibrato" },
  approfondito: { lessons: 12, hours: 40, label: "ampio" },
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
  const preferredTeacher = extractTeacherPreference(intakeText);
  const level = extractLevel(intakeText);
  const hoursPerWeek = extractHours(intakeText);

  const research = await gatherResearch(topic, lang, {
    preferredTeacher: preferredTeacher || undefined,
  });

  const researchContext = serializeResearch(research);

  let plans: GeneratedPlan[] = [];

  try {
    const { text } = await generateWithFallback(user.id, {
      system: PLANS_SYSTEM,
      prompt: `Argomento utente: ${topic}
Argomento normalizzato (USA QUESTO): ${research.topicCore}
Token argomento: ${research.topicTokens.join(", ") || "(nessuno)"}
Livello utente: ${level || "non specificato"}
Ore/settimana dichiarate: ${hoursPerWeek || "n/d"}
Lingua richiesta (VINCOLANTE): ${lang}
Strategia ricerca: ${research.strategy}
Canali top nelle risorse: ${topChannels(research).join(", ") || "(nessuno)"}
${lang === "it" ? "Preferisci risorse italiane; non inventare video in altra lingua." : lang === "en" ? "Preferisci risorse inglesi." : "Bilancia italiano e inglese."}
${preferredTeacher ? `Preferenza insegnante/canale (prioritaria): “${preferredTeacher}”. Usa video di questo canale se pertinenti.` : "Nessuna preferenza insegnante: diversifica i canali tra i 3 piani."}

REGOLA ASSOLUTA: ogni lezione riguarda SOLO “${research.topicCore}”.
REGOLA ID: youtube_id SOLO da risorse sotto (mai inventati).
REGOLA ORDINE: se strategy=playlist, rispetta position degli episodi.
REGOLA DIVERSITÀ: i 3 piani devono divergere per profondità E, se possibile, mix di insegnanti.
REGOLA AUTHOR: author = channelTitle reale dalla ricerca.

Intake:
${intakeText}

Risorse verificate:
${researchContext}`,
    });

    const parsed = JSON.parse(extractJson(text)) as { plans?: unknown[] };
    plans = normalizePlans(
      (parsed.plans || []).map(coercePlan),
      research,
      preferredTeacher
    );
  } catch {
    plans = fallbackPlans(research, preferredTeacher, level);
  }

  // Guarantee we always have 3 solid variants
  if (plans.length < 3) {
    const fb = fallbackPlans(research, preferredTeacher, level);
    for (const v of ["veloce", "bilanciato", "approfondito"] as PlanVariant[]) {
      if (!plans.find((p) => p.variant === v)) {
        const fill = fb.find((p) => p.variant === v);
        if (fill) plans.push(fill);
      }
    }
  }

  await db.delete(planCandidates).where(eq(planCandidates.sessionId, sessionId));

  await db.insert(planCandidates).values(
    plans.slice(0, 3).map((p, i) => ({
      sessionId,
      userId: user.id,
      variant: p.variant,
      title: cleanCourseTitle(p.title, p.variant),
      summary: enrichSummary(p, research),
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
    count: Math.min(plans.length, 3),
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
          channelTitle: e.channelTitle || p.channelTitle,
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

function extractLevel(intakeText: string): string {
  const m = intakeText.match(
    /livello:\s*(principiante|intermedio|avanzato)/i
  );
  return m?.[1]?.toLowerCase() || "";
}

function extractHours(intakeText: string): number | null {
  const m = intakeText.match(/ore\/settimana:\s*(\d+)/i);
  if (!m) return null;
  const n = Number(m[1]);
  return Number.isFinite(n) ? n : null;
}

function topChannels(research: ResearchBundle, max = 6): string[] {
  const counts = new Map<string, number>();
  for (const v of research.videos) {
    const c = v.channelTitle?.trim();
    if (!c) continue;
    counts.set(c, (counts.get(c) || 0) + 1);
  }
  for (const p of research.playlists) {
    const c = p.channelTitle?.trim();
    if (!c) continue;
    counts.set(c, (counts.get(c) || 0) + 3);
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, max)
    .map(([name]) => name);
}

/** Accept both snake_case and legacy AI shapes. */
function coercePlan(raw: unknown): GeneratedPlan {
  const p = (raw || {}) as Record<string, unknown>;
  const variantRaw = String(p.variant || "").toLowerCase();
  const variantMap: Record<string, PlanVariant> = {
    veloce: "veloce",
    bilanciato: "bilanciato",
    approfondito: "approfondito",
    fondamenti: "veloce",
    progetto: "bilanciato",
    intensivo: "approfondito",
  };
  const variant = variantMap[variantRaw] || "bilanciato";

  let lessons = (p.lessons_draft || p.lessonsDraft || []) as LessonDraft[];
  if (!lessons.length && Array.isArray(p.modules)) {
    // Flatten nested module.lessons from older schema
    const flat: LessonDraft[] = [];
    for (const mod of p.modules as Record<string, unknown>[]) {
      const nested = (mod.lessons || []) as Record<string, unknown>[];
      for (const l of nested) {
        const typeRaw = String(l.type || "video");
        const type: LessonDraft["type"] =
          typeRaw === "article" || typeRaw === "docs" || typeRaw === "doc"
            ? "doc"
            : typeRaw === "quiz"
              ? "quiz"
              : "video";
        flat.push({
          title: String(l.title || "Lezione"),
          type,
          author: typeof l.author === "string" ? l.author : undefined,
          youtube_id:
            (l.youtube_id as string) ||
            (l.youtubeId as string) ||
            undefined,
          source_url:
            (l.source_url as string) || (l.url as string) || undefined,
          duration_seconds:
            typeof l.duration_seconds === "number"
              ? l.duration_seconds
              : typeof l.durationMinutes === "number"
                ? Math.round(Number(l.durationMinutes) * 60)
                : undefined,
          description:
            typeof l.description === "string" ? l.description : undefined,
          why: typeof l.why === "string" ? l.why : undefined,
        });
      }
    }
    lessons = flat;
  }

  const modules = (Array.isArray(p.modules) ? p.modules : [])
    .map((m) => {
      const mod = m as Record<string, unknown>;
      return {
        title: String(mod.title || "Modulo"),
        description: String(mod.description || ""),
        estimated_hours:
          typeof mod.estimated_hours === "number"
            ? mod.estimated_hours
            : typeof mod.estimatedHours === "number"
              ? mod.estimatedHours
              : undefined,
      } satisfies PlanModule;
    })
    .filter((m) => m.title);

  const hours =
    typeof p.estimated_hours === "number"
      ? p.estimated_hours
      : typeof p.estimatedHours === "number"
        ? p.estimatedHours
        : VARIANT_TARGETS[variant].hours;

  return {
    variant,
    title: String(p.title || "Percorso"),
    summary: String(p.summary || ""),
    estimated_hours: hours,
    modules: modules.length
      ? modules
      : defaultModules(variant, String(p.title || "argomento")),
    lessons_draft: lessons,
  };
}

function defaultModules(variant: PlanVariant, topic: string): PlanModule[] {
  if (variant === "veloce") {
    return [
      { title: "Fondamenta", description: `Basi di ${topic}`, estimated_hours: 4 },
      { title: "Pratica", description: "Applicazione rapida", estimated_hours: 4 },
    ];
  }
  if (variant === "approfondito") {
    return [
      {
        title: "Fondamenta complete",
        description: "Dal zero in profondità",
        estimated_hours: 12,
      },
      { title: "Intermedio", description: "Casi reali", estimated_hours: 14 },
      { title: "Avanzato", description: "Mastery", estimated_hours: 14 },
    ];
  }
  return [
    { title: "Basi", description: "Setup e concetti", estimated_hours: 6 },
    {
      title: "Approfondimento",
      description: "Pattern e pratica",
      estimated_hours: 8,
    },
    { title: "Progetto", description: "Metti in pratica", estimated_hours: 6 },
  ];
}

function videoPoolForVariant(
  variant: PlanVariant,
  research: ResearchBundle,
  preferredTeacher = ""
): SearchHit[] {
  const base = orderedVideoPool(research);
  if (!base.length) return [];

  // Prefer teacher matches first when requested
  const sorted = preferredTeacher
    ? [...base].sort((a, b) => {
        const am = channelPref(a.channelTitle, preferredTeacher);
        const bm = channelPref(b.channelTitle, preferredTeacher);
        if (bm !== am) return bm - am;
        return (a.playlistPosition ?? 999) - (b.playlistPosition ?? 999);
      })
    : base;

  const target = VARIANT_TARGETS[variant].lessons;
  if (variant === "veloce") {
    // Sample: start + mid + later essentials (skip dense consecutive dumps)
    return sampleAcross(sorted, Math.min(target + 2, sorted.length));
  }
  if (variant === "approfondito") {
    return sorted.slice(0, Math.min(sorted.length, target + 4));
  }
  // bilanciato: contiguous pedagogical stretch
  return sorted.slice(0, Math.min(sorted.length, target + 3));
}

function channelPref(channel: string | undefined, preferred: string): number {
  if (!channel || !preferred) return 0;
  const c = channel.toLowerCase();
  const p = preferred.toLowerCase();
  if (c === p) return 2;
  if (c.includes(p) || p.includes(c)) return 1;
  return 0;
}

/** Spread picks across the pool so "veloce" isn't just the first 5 episodes. */
function sampleAcross(pool: SearchHit[], count: number): SearchHit[] {
  if (pool.length <= count) return pool;
  const out: SearchHit[] = [];
  const used = new Set<number>();
  for (let i = 0; i < count; i++) {
    const idx = Math.round((i * (pool.length - 1)) / Math.max(count - 1, 1));
    let j = idx;
    while (used.has(j) && j < pool.length - 1) j++;
    while (used.has(j) && j > 0) j--;
    used.add(j);
    out.push(pool[j]);
  }
  return out;
}

function diversifyByChannel(
  pool: SearchHit[],
  count: number,
  maxPerChannel = 3
): SearchHit[] {
  const out: SearchHit[] = [];
  const perChannel = new Map<string, number>();
  const used = new Set<string>();

  const tryPick = (strict: boolean) => {
    for (const v of pool) {
      if (!v.youtubeId || used.has(v.youtubeId)) continue;
      const ch = (v.channelTitle || "unknown").toLowerCase();
      const n = perChannel.get(ch) || 0;
      if (strict && n >= maxPerChannel) continue;
      used.add(v.youtubeId);
      perChannel.set(ch, n + 1);
      out.push(v);
      if (out.length >= count) return;
    }
  };

  tryPick(true);
  if (out.length < count) tryPick(false);
  return out;
}

function normalizePlans(
  plans: GeneratedPlan[],
  research: ResearchBundle,
  preferredTeacher = ""
): GeneratedPlan[] {
  const variants: PlanVariant[] = ["veloce", "bilanciato", "approfondito"];
  const globalUsed = new Set<string>();

  return variants.map((variant, i) => {
    const found =
      plans.find((p) => p.variant === variant) ||
      plans[i] ||
      fallbackPlans(research, preferredTeacher)[i];

    const pool = videoPoolForVariant(variant, research, preferredTeacher);
    const target = VARIANT_TARGETS[variant].lessons;
    const used = new Set<string>();
    const lessons: LessonDraft[] = [];

    // Keep AI lesson structure when possible, repair IDs from pool
    for (const l of found.lessons_draft || []) {
      if (l.type === "quiz" || l.type === "doc") {
        lessons.push(l);
        continue;
      }
      if (
        l.youtube_id &&
        pool.some((v) => v.youtubeId === l.youtube_id) &&
        !used.has(l.youtube_id)
      ) {
        const hit = pool.find((v) => v.youtubeId === l.youtube_id)!;
        used.add(l.youtube_id);
        globalUsed.add(l.youtube_id);
        lessons.push({
          ...l,
          title: l.title || hit.title,
          author: l.author || hit.channelTitle || "YouTube",
          source_url: l.source_url || hit.url,
          duration_seconds: l.duration_seconds ?? hit.durationSeconds,
        });
        continue;
      }

      const next = pickNext(pool, used, preferredTeacher);
      if (!next?.youtubeId) continue;
      used.add(next.youtubeId);
      globalUsed.add(next.youtubeId);
      lessons.push({
        title: l.title || next.title,
        type: "video",
        author: next.channelTitle || l.author || "YouTube",
        youtube_id: next.youtubeId,
        source_url: next.url,
        duration_seconds: next.durationSeconds ?? l.duration_seconds,
        description: l.description || `Video su ${research.topicCore}`,
        why: l.why || "Risorsa verificata dalla ricerca",
      });
    }

    // Top up to target with diversified channels
    if (lessons.filter((l) => l.type === "video").length < target) {
      const need =
        target - lessons.filter((l) => l.type === "video").length;
      const extras = diversifyByChannel(
        pool.filter((v) => v.youtubeId && !used.has(v.youtubeId!)),
        need,
        variant === "veloce" ? 2 : 3
      );
      for (const hit of extras) {
        if (!hit.youtubeId) continue;
        used.add(hit.youtubeId);
        lessons.push({
          title: hit.title,
          type: "video",
          author: hit.channelTitle || "YouTube",
          youtube_id: hit.youtubeId,
          source_url: hit.url,
          duration_seconds: hit.durationSeconds,
          description: `Video su ${research.topicCore}`,
          why: "Completamento del percorso",
        });
      }
    }

    // Ensure one quiz near the end for bilanciato/approfondito
    if (
      (variant === "bilanciato" || variant === "approfondito") &&
      !lessons.some((l) => l.type === "quiz")
    ) {
      lessons.push({
        title: `Quiz: ${research.topicCore}`,
        type: "quiz",
        author: "Apprendimy",
        description: "Verifica quanto hai appreso",
        why: "Checkpoint di apprendimento",
      });
    }

    // Ensure one doc when available
    if (
      research.web[0] &&
      !lessons.some((l) => l.type === "doc") &&
      variant !== "veloce"
    ) {
      const insertAt = Math.min(2, lessons.length);
      lessons.splice(insertAt, 0, {
        title: research.web[0].title,
        type: "doc",
        author: guessAuthor({
          type: "doc",
          source_url: research.web[0].url,
          title: research.web[0].title,
        }),
        source_url: research.web[0].url,
        description: "Documentazione / articolo gratuito",
        why: "Lettura di supporto",
      });
    }

    const hours =
      found.estimated_hours ||
      Math.max(
        VARIANT_TARGETS[variant].hours,
        Math.round(
          lessons.reduce((s, l) => s + (l.duration_seconds || 900), 0) / 3600
        )
      );

    return {
      variant,
      title: cleanCourseTitle(found.title || research.topicCore, variant),
      summary: found.summary || "",
      estimated_hours: hours,
      modules:
        found.modules?.length > 0
          ? found.modules
          : defaultModules(variant, research.topicCore),
      lessons_draft: lessons,
    };
  });
}

function pickNext(
  pool: SearchHit[],
  used: Set<string>,
  preferredTeacher: string
): SearchHit | undefined {
  const available = pool.filter((v) => v.youtubeId && !used.has(v.youtubeId));
  if (!available.length) return undefined;
  if (preferredTeacher) {
    const match = available.find(
      (v) => channelPref(v.channelTitle, preferredTeacher) > 0
    );
    if (match) return match;
  }
  return available[0];
}

function orderedVideoPool(research: ResearchBundle): SearchHit[] {
  const best = research.playlists[0];
  if (
    (research.strategy === "playlist" || research.strategy === "mixed") &&
    best?.episodes?.length
  ) {
    const fromPl = best.episodes.map((ep) => ({
      title: ep.title,
      url: ep.url,
      snippet: "",
      source: "youtube" as const,
      youtubeId: ep.youtubeId,
      durationSeconds: ep.durationSeconds,
      channelTitle: ep.channelTitle || best.channelTitle,
      playlistId: best.playlistId,
      playlistPosition: ep.position,
      topicRelevance: best.topicRelevance,
    }));
    if (research.strategy === "mixed") {
      // Playlist spine + ranked singles not already in playlist
      const ids = new Set(fromPl.map((v) => v.youtubeId));
      const extras = research.videos.filter(
        (v) => v.youtubeId && !ids.has(v.youtubeId)
      );
      return [...fromPl, ...extras];
    }
    return fromPl;
  }
  return research.videos;
}

function enrichSummary(plan: GeneratedPlan, research: ResearchBundle): string {
  if (plan.summary?.trim()) {
    // Append teachers if missing
    const teachers = [
      ...new Set(
        (plan.lessons_draft || [])
          .map((l) => l.author)
          .filter(
            (a): a is string =>
              Boolean(a) && a !== "Apprendimy" && a !== "Da assegnare"
          )
      ),
    ].slice(0, 3);
    if (
      teachers.length &&
      !teachers.some((t) =>
        plan.summary.toLowerCase().includes(t.toLowerCase())
      )
    ) {
      return `${plan.summary.trim()} Insegnanti: ${teachers.join(", ")}.`;
    }
    return plan.summary.trim();
  }
  const fromPlaylist = Boolean(research.playlists[0]?.episodes?.length);
  const playlistTitle = research.playlists[0]?.title;
  const base = fromPlaylist
    ? `Percorso ${VARIANT_TARGETS[plan.variant].label} su ${research.topicCore}, basato su “${playlistTitle}”.`
    : `Percorso ${VARIANT_TARGETS[plan.variant].label} su ${research.topicCore} con risorse gratuite verificate.`;
  const teachers = topChannels(research, 3);
  return teachers.length
    ? `${base} Tra gli insegnanti: ${teachers.join(", ")}.`
    : base;
}

function fallbackPlans(
  research: ResearchBundle,
  preferredTeacher = "",
  level = ""
): GeneratedPlan[] {
  const topic = research.topicCore;
  const web = research.web;
  const fromPlaylist = Boolean(research.playlists[0]?.episodes?.length);
  const playlistTitle = research.playlists[0]?.title;

  const levelHoursBoost =
    level === "avanzato" ? 1.15 : level === "principiante" ? 0.9 : 1;

  const buildLessons = (variant: PlanVariant): LessonDraft[] => {
    const pool = videoPoolForVariant(variant, research, preferredTeacher);
    const target = VARIANT_TARGETS[variant].lessons;
    const picks = diversifyByChannel(
      pool,
      target,
      variant === "veloce" ? 2 : 4
    );
    const out: LessonDraft[] = picks.map((hit, i) => ({
      title: hit.title || `Lezione ${i + 1}: ${topic}`,
      type: "video" as const,
      author: hit.channelTitle || "YouTube",
      youtube_id: hit.youtubeId,
      source_url: hit.url,
      duration_seconds: hit.durationSeconds,
      description: fromPlaylist
        ? `Episodio della playlist “${playlistTitle}”`
        : `Video gratuito su ${topic}`,
      why: fromPlaylist
        ? "Ordine didattico della playlist selezionata"
        : "Video selezionato dalla ricerca sull'argomento",
    }));

    if (!out.length) {
      for (let i = 0; i < Math.min(target, 4); i++) {
        out.push({
          title: `${topic} — parte ${i + 1}`,
          type: "video",
          author: "Da assegnare",
          description: `Cercare un video gratis su: ${topic}`,
          why: "Nessun video verificato trovato automaticamente",
        });
      }
    }

    if (web[0] && variant !== "veloce") {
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

    if (variant !== "veloce") {
      out.push({
        title: `Quiz: ${topic}`,
        type: "quiz",
        author: "Apprendimy",
        description: "Verifica quanto hai appreso",
        why: "Checkpoint di apprendimento",
      });
    }
    return out;
  };

  const summaryPlaylist = fromPlaylist
    ? `Basato sulla playlist “${playlistTitle}”, con episodi in ordine.`
    : `Risorse gratuite selezionate su ${topic}.`;

  return (
    ["veloce", "bilanciato", "approfondito"] as PlanVariant[]
  ).map((variant) => {
    const lessons = buildLessons(variant);
    const teachers = [
      ...new Set(
        lessons
          .map((l) => l.author)
          .filter((a): a is string => Boolean(a) && a !== "Apprendimy")
      ),
    ].slice(0, 3);
    return {
      variant,
      title: cleanCourseTitle(topic, variant),
      summary: `Percorso ${VARIANT_TARGETS[variant].label} su ${topic}. ${summaryPlaylist}${
        teachers.length ? ` Insegnanti: ${teachers.join(", ")}.` : ""
      }`,
      estimated_hours: Math.round(
        VARIANT_TARGETS[variant].hours * levelHoursBoost
      ),
      modules: defaultModules(variant, topic),
      lessons_draft: lessons,
    };
  });
}
