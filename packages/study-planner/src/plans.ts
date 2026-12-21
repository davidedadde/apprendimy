import { LOCALES } from "./locales.ts";
import { teacherMatchScore } from "./ranking.ts";
import type {
  PlanLesson,
  PlanLocale,
  PlanModule,
  PlanVariant,
  ResearchBundle,
  SearchHit,
  StudyLevel,
  StudyPlan,
} from "./types.ts";

export const VARIANTS: readonly PlanVariant[] = ["quick", "balanced", "deep"];

const TARGETS: Record<PlanVariant, { lessons: number; hours: number }> = {
  quick: { lessons: 5, hours: 8 },
  balanced: { lessons: 8, hours: 20 },
  deep: { lessons: 12, hours: 40 },
};

const LEVEL_HOURS: Record<StudyLevel, number> = {
  beginner: 0.9,
  intermediate: 1,
  advanced: 1.15,
};

/** A plan as written by the model, before it is checked against the research. */
export type DraftPlan = Partial<Omit<StudyPlan, "lessons" | "modules">> & {
  lessons: PlanLesson[];
  modules: PlanModule[];
};

type Json = Record<string, unknown>;
const text = (v: unknown) =>
  typeof v === "string" && v.trim() ? v.trim() : undefined;
const positive = (v: unknown) =>
  typeof v === "number" && Number.isFinite(v) && v > 0 ? v : undefined;
const objects = (v: unknown): Json[] =>
  Array.isArray(v) ? v.filter((x) => x && typeof x === "object") : [];

/** Reads the model reply. Throws when it contains no usable plan. */
export function parseDrafts(reply: string): DraftPlan[] {
  const start = reply.indexOf("{");
  const end = reply.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("The model returned no JSON");

  const data = JSON.parse(reply.slice(start, end + 1)) as Json;
  const drafts = objects(data.plans).map((plan): DraftPlan => {
    const modules = objects(plan.modules);
    // Some models nest lessons inside modules.
    const lessons = objects(plan.lessons).length
      ? objects(plan.lessons)
      : modules.flatMap((m) => objects(m.lessons));
    return {
      variant: VARIANTS.find((v) => v === plan.variant),
      title: text(plan.title),
      summary: text(plan.summary),
      estimatedHours: positive(plan.estimatedHours),
      modules: modules.flatMap((m) => {
        const title = text(m.title);
        return title
          ? {
              title,
              description: text(m.description) ?? "",
              estimatedHours: positive(m.estimatedHours),
            }
          : [];
      }),
      lessons: lessons.map((l) => ({
        type: l.type === "doc" || l.type === "quiz" ? l.type : "video",
        title: text(l.title) ?? "",
        author: text(l.author),
        youtubeId: text(l.youtubeId),
        sourceUrl: text(l.sourceUrl),
        description: text(l.description),
        why: text(l.why),
      })),
    };
  });
  if (!drafts.length) throw new Error("The model returned no plans");
  return drafts;
}

export type BuildOptions = {
  locale: PlanLocale;
  preferredTeacher?: string;
  level?: StudyLevel;
};

/**
 * Builds the three plans. Drafts guide structure and wording, but every video
 * and document comes from the research. Without drafts, the research is enough.
 */
export function buildPlans(
  research: ResearchBundle,
  drafts: readonly DraftPlan[],
  options: BuildOptions
): StudyPlan[] {
  return VARIANTS.map((variant, i) => {
    const unnamed = drafts[i]?.variant ? undefined : drafts[i];
    const draft = drafts.find((d) => d.variant === variant) ?? unnamed;
    return buildPlan(variant, research, draft, options);
  });
}

function buildPlan(
  variant: PlanVariant,
  research: ResearchBundle,
  draft: DraftPlan | undefined,
  { locale, preferredTeacher = "", level }: BuildOptions
): StudyPlan {
  const t = LOCALES[locale];
  const topic = research.topicCore;
  const target = TARGETS[variant];
  const playlist = usesPlaylist(research)
    ? research.playlists[0]?.title
    : undefined;
  const pool = videoPool(variant, research, preferredTeacher);
  const byId = new Map(pool.map((v) => [v.youtubeId, v]));
  const usedVideos = new Set<string>();
  const usedDocs = new Set<string>();

  const videoLesson = (hit: SearchHit, from?: PlanLesson): PlanLesson => {
    usedVideos.add(hit.youtubeId!);
    return {
      type: "video",
      title: from?.title || hit.title,
      author: hit.channelTitle || "YouTube",
      youtubeId: hit.youtubeId,
      sourceUrl: hit.url,
      durationSeconds: hit.durationSeconds,
      description: from?.description || t.videoDescription(topic, playlist),
      why: from?.why || t.videoWhy,
    };
  };
  const docLesson = (hit: SearchHit, from?: PlanLesson): PlanLesson => {
    usedDocs.add(hit.url);
    return {
      type: "doc",
      title: from?.title || hit.title,
      author: from?.author,
      sourceUrl: hit.url,
      description: from?.description || t.docDescription,
      why: from?.why || t.docWhy,
    };
  };
  const quizLesson = (from?: PlanLesson): PlanLesson => ({
    type: "quiz",
    title: from?.title || t.quizTitle(topic),
    description: from?.description || t.quizDescription,
    why: from?.why || t.quizWhy,
  });

  const lessons: PlanLesson[] = [];
  for (const lesson of draft?.lessons ?? []) {
    if (lesson.type === "quiz") {
      lessons.push(quizLesson(lesson));
    } else if (lesson.type === "doc") {
      const free = research.web.filter((w) => !usedDocs.has(w.url));
      const known = free.find((w) => w.url === lesson.sourceUrl);
      if (known) lessons.push(docLesson(known, lesson));
      else if (free[0]) lessons.push(docLesson(free[0]));
    } else {
      const known = byId.get(lesson.youtubeId);
      if (known && !usedVideos.has(known.youtubeId!)) {
        lessons.push(videoLesson(known, lesson));
      } else {
        // The title described another video, so it is not reused.
        const next = pool.find((v) => !usedVideos.has(v.youtubeId!));
        if (next) lessons.push(videoLesson(next));
      }
    }
  }

  // Keep a closing quiz at the end when adding videos.
  const closing: PlanLesson[] = [];
  while (lessons.at(-1)?.type === "quiz") closing.unshift(lessons.pop()!);

  const missing = target.lessons - usedVideos.size;
  if (missing > 0) {
    const rest = pool.filter((v) => !usedVideos.has(v.youtubeId!));
    const perChannel = variant === "quick" ? 2 : 3;
    for (const hit of diversifyByChannel(rest, missing, perChannel)) {
      lessons.push(videoLesson(hit));
    }
  }
  if (!usedVideos.size) {
    for (let part = 1; part <= Math.min(target.lessons, 4); part++) {
      lessons.push({
        type: "video",
        title: t.missingTitle(topic, part),
        description: t.missingDescription(topic),
        why: t.missingWhy,
      });
    }
  }
  if (variant !== "quick") {
    if (research.web[0] && !usedDocs.size) {
      lessons.splice(Math.min(2, lessons.length), 0, docLesson(research.web[0]));
    }
    if (![...lessons, ...closing].some((l) => l.type === "quiz")) {
      closing.push(quizLesson());
    }
  }
  lessons.push(...closing);

  return {
    variant,
    title: draft?.title || topic,
    summary: withTeachers(
      draft?.summary || t.summary(t.variantLabel[variant], topic, playlist),
      lessons,
      t.teachers
    ),
    estimatedHours:
      draft?.estimatedHours ||
      Math.round(target.hours * (level ? LEVEL_HOURS[level] : 1)),
    modules: draft?.modules.length ? draft.modules : t.modules(topic)[variant],
    lessons,
  };
}

function withTeachers(
  summary: string,
  lessons: PlanLesson[],
  format: (names: string) => string
): string {
  const names = [
    ...new Set(
      lessons.flatMap((l) => (l.youtubeId && l.author ? l.author : []))
    ),
  ].slice(0, 3);
  const lower = summary.toLowerCase();
  if (!names.length || names.some((n) => lower.includes(n.toLowerCase()))) {
    return summary;
  }
  return `${summary} ${format(names.join(", "))}`;
}

function usesPlaylist(research: ResearchBundle): boolean {
  return (
    (research.strategy === "playlist" || research.strategy === "mixed") &&
    Boolean(research.playlists[0]?.episodes.length)
  );
}

function orderedVideos(research: ResearchBundle): SearchHit[] {
  const best = research.playlists[0];
  if (!best || !usesPlaylist(research)) {
    return research.videos.filter((v) => v.youtubeId);
  }
  const episodes = best.episodes.map((ep): SearchHit => ({
    title: ep.title,
    url: ep.url,
    snippet: "",
    source: "youtube",
    youtubeId: ep.youtubeId,
    durationSeconds: ep.durationSeconds,
    channelTitle: ep.channelTitle || best.channelTitle,
    playlistId: best.playlistId,
    playlistPosition: ep.position,
  }));
  if (research.strategy === "playlist") return episodes;
  const ids = new Set(episodes.map((e) => e.youtubeId));
  return [
    ...episodes,
    ...research.videos.filter((v) => v.youtubeId && !ids.has(v.youtubeId)),
  ];
}

function videoPool(
  variant: PlanVariant,
  research: ResearchBundle,
  preferredTeacher: string
): SearchHit[] {
  const videos = orderedVideos(research);
  if (preferredTeacher) {
    // Stable sort: the original order is kept among equal matches.
    videos.sort(
      (a, b) =>
        teacherMatchScore(b.channelTitle, preferredTeacher) -
        teacherMatchScore(a.channelTitle, preferredTeacher)
    );
  }
  const target = TARGETS[variant].lessons;
  if (variant === "quick") return sampleAcross(videos, target + 2);
  return videos.slice(0, target + (variant === "deep" ? 4 : 3));
}

/** Spreads picks over the pool, so "quick" is not just the first episodes. */
function sampleAcross(pool: SearchHit[], count: number): SearchHit[] {
  if (pool.length <= count) return pool;
  return Array.from(
    { length: count },
    (_, i) => pool[Math.round((i * (pool.length - 1)) / (count - 1))]!
  );
}

function diversifyByChannel(
  pool: SearchHit[],
  count: number,
  maxPerChannel: number
): SearchHit[] {
  const perChannel = new Map<string, number>();
  const picked = new Set<SearchHit>();
  for (const hit of pool) {
    if (picked.size >= count) break;
    const channel = (hit.channelTitle || "unknown").toLowerCase();
    const used = perChannel.get(channel) ?? 0;
    if (used >= maxPerChannel) continue;
    perChannel.set(channel, used + 1);
    picked.add(hit);
  }
  for (const hit of pool) {
    if (picked.size >= count) break;
    picked.add(hit);
  }
  // Return them in pool order, which is the teaching order for playlists.
  return pool.filter((hit) => picked.has(hit));
}
