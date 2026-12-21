import type {
  PlaylistEpisode,
  PlaylistHit,
  SearchHit,
  StudyLanguage,
} from "./types.ts";

export const PAYWALL =
  /udemy|coursera|skillshare|pluralsight|linkedin\.com\/learning|masterclass|domestika|paid|subscribe|premium/i;

const TRUSTED_DOCS =
  /developer\.mozilla\.org|freecodecamp\.org|w3schools\.com|docs\.|github\.com|wikipedia\.org|khanacademy|mit\.edu|stanford\.edu|html\.it|youtube\.com|youtu\.be/i;

const ITALIAN_SIGNAL =
  /[àèéìòù]|\bin italiano\b|\bitaliano\b|\blezione\b|\bcorso\b|\bspiegazione\b|\bguida\b|\bprincipianti\b|\bdal zero\b/;
const STRONG_ENGLISH =
  /\b(how to|full course|crash course|for beginners|learn .+ in|complete course|tutorial|explained|walkthrough|step by step|getting started)\b/i;

export const JUNK_VIDEO =
  /^(private video|deleted video)$|#shorts\b|\bshorts\b|\blive\b|\bstream\b|\bpodcast\b|\breaction\b|\bmashup\b|\boutro\b|\bend screen\b/i;

/** Common topic aliases so "js" matches "javascript", etc. */
const TOPIC_ALIASES: Record<string, string[]> = {
  javascript: ["js", "ecmascript", "nodejs", "node"],
  typescript: ["ts"],
  python: ["py", "django", "flask", "fastapi"],
  react: ["reactjs", "react.js", "nextjs", "next.js"],
  java: ["jvm", "spring"],
  csharp: ["c#", "dotnet", ".net"],
  cpp: ["c++", "cplusplus"],
  sql: ["mysql", "postgres", "postgresql", "sqlite"],
  html: ["css", "frontend"],
  css: ["html", "tailwind"],
  linux: ["ubuntu", "bash", "shell"],
  piano: ["pianoforte", "tastiera"],
  chitarra: ["guitar"],
  matematica: ["math", "calculus", "algebra"],
  fisica: ["physics"],
  inglese: ["english"],
  spagnolo: ["spanish", "español"],
};

/** If topic is A, titles that strongly push B should be rejected. */
const TOPIC_CONFLICTS: Record<string, string[]> = {
  python: ["javascript", "java script", "typescript", "react", "nodejs", "c++", "csharp"],
  javascript: ["python", "django", "flask", "java spring", "kotlin"],
  java: ["javascript", "python", "typescript"],
  react: ["angular", "vue ", "svelte", "flutter"],
  piano: ["chitarra", "guitar", "batteria", "violin"],
  chitarra: ["piano", "pianoforte", "batteria"],
  sql: ["nosql mongodb only", "graphql only"],
};

const STOPWORDS = new Set([
  "voglio",
  "vorrei",
  "imparare",
  "studiare",
  "apprendere",
  "capire",
  "sapere",
  "fare",
  "un",
  "una",
  "uno",
  "il",
  "lo",
  "la",
  "i",
  "gli",
  "le",
  "di",
  "da",
  "del",
  "della",
  "dei",
  "delle",
  "in",
  "su",
  "per",
  "con",
  "a",
  "e",
  "o",
  "che",
  "mi",
  "ti",
  "ci",
  "si",
  "corso",
  "tutorial",
  "lezione",
  "lezioni",
  "video",
  "gratis",
  "gratuito",
  "free",
  "please",
  "help",
  "learn",
  "learning",
  "study",
  "how",
  "to",
  "the",
  "and",
  "or",
  "of",
  "my",
  "me",
  "i",
  "want",
  "would",
  "like",
  "about",
  "base",
  "basi",
  "livello",
  "principiante",
  "principianti",
  "beginner",
  "beginners",
  "intermedio",
  "avanzato",
  "italiano",
  "inglese",
  "mix",
]);

/** Strip chatter and keep the subject the user wants to learn. */
export function extractTopicCore(raw: string): {
  topic: string;
  topicCore: string;
  topicTokens: string[];
} {
  const topic = raw.trim().slice(0, 200);
  const cleaned = topic
    .toLowerCase()
    .replace(
      /\b(voglio|vorrei|mi piacerebbe)\s+(imparare|studiare|apprendere|capire)\b/gi,
      " "
    )
    .replace(
      /\b(i want to|i'd like to|i would like to)\s+(learn|study)\b/gi,
      " "
    )
    .replace(/[^\p{L}\p{N}\s+#.-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

  const tokens = cleaned
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2 && !STOPWORDS.has(t));

  // Prefer multi-word meaningful core; fall back to original if empty
  const topicCore = (tokens.length ? tokens.join(" ") : cleaned || topic).slice(
    0,
    120
  );

  return { topic, topicCore, topicTokens: tokens.slice(0, 8) };
}

export function normalizeLangCode(code?: string | null): "it" | "en" | "unknown" {
  if (!code) return "unknown";
  const c = code.toLowerCase();
  if (c.startsWith("it")) return "it";
  if (c.startsWith("en")) return "en";
  return "unknown";
}

export function inferLanguageFromText(
  title: string,
  snippet: string
): "it" | "en" | "unknown" {
  const blob = `${title} ${snippet}`;
  const hasIt = ITALIAN_SIGNAL.test(blob);
  const hasEn = STRONG_ENGLISH.test(blob);
  if (hasIt && !hasEn) return "it";
  if (hasEn && !hasIt) return "en";
  if (hasIt) return "it";
  if (hasEn) return "en";
  return "unknown";
}

/** 0..1 — topic token coverage with aliases + word-ish matching. */
export function topicRelevanceScore(
  title: string,
  snippet: string,
  tokens: string[]
): number {
  if (!tokens.length) return 0.5;
  const blob = ` ${title} ${snippet} `.toLowerCase();
  let hits = 0;
  for (const tok of tokens) {
    const t = tok.toLowerCase();
    if (tokenInBlob(blob, t)) {
      hits += 1;
      continue;
    }
    const aliases = TOPIC_ALIASES[t] || [];
    if (aliases.some((a) => tokenInBlob(blob, a))) hits += 1;
  }
  return hits / tokens.length;
}

function tokenInBlob(blob: string, token: string): boolean {
  if (!token) return false;
  if (token.length <= 2) {
    // short tokens (js, c#, py): require non-letter boundaries
    const re = new RegExp(
      `(^|[^\\p{L}\\p{N}])${escapeRegExp(token)}([^\\p{L}\\p{N}]|$)`,
      "iu"
    );
    return re.test(blob);
  }
  return blob.includes(token);
}

function escapeRegExp(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function topicPasses(relevance: number, tokens: string[]): boolean {
  if (!tokens.length) return true;
  if (tokens.length === 1) return relevance >= 1;
  if (tokens.length === 2) return relevance >= 0.5;
  // Require at least ~half the tokens for multi-word topics
  return relevance >= 0.45;
}

/** True if title/snippet pushes a conflicting subject. */
export function rejectConflictingTopics(
  title: string,
  snippet: string,
  tokens: string[]
): boolean {
  if (!tokens.length) return false;
  const blob = `${title} ${snippet}`.toLowerCase();
  for (const tok of tokens) {
    const conflicts = TOPIC_CONFLICTS[tok.toLowerCase()];
    if (!conflicts) continue;
    for (const bad of conflicts) {
      if (blob.includes(bad) && !tokens.some((t) => bad.includes(t.toLowerCase()))) {
        // Allow if the conflict word is also an alias of our topic
        return true;
      }
    }
  }
  return false;
}

export function scoreHit(
  hit: SearchHit,
  lang: StudyLanguage,
  topicTokens: string[] = []
): number {
  const relevance =
    hit.topicRelevance ??
    topicRelevanceScore(hit.title, hit.snippet, topicTokens);

  // Hard gate: off-topic material must not survive
  if (!topicPasses(relevance, topicTokens)) return -1000;
  if (rejectConflictingTopics(hit.title, hit.snippet, topicTokens)) return -1000;
  if (JUNK_VIDEO.test(hit.title)) return -1000;

  let score = 20 + Math.round(relevance * 80);

  if (TRUSTED_DOCS.test(hit.url)) score += 18;
  if (hit.source === "youtube") score += 8;
  if (hit.youtubeId) score += 4;
  if (PAYWALL.test(hit.url) || PAYWALL.test(hit.title)) score -= 100;

  const blob = `${hit.title} ${hit.snippet}`.toLowerCase();
  const textHint =
    hit.languageHint || inferLanguageFromText(hit.title, hit.snippet);
  const audioHint = normalizeLangCode(hit.defaultAudioLanguage);

  // Language is a preference, not a topic override
  if (lang === "it") {
    if (audioHint === "it") score += 28;
    else if (audioHint === "en") score -= 22;
    if (textHint === "it") score += 16;
    else if (textHint === "en") score -= 12;
    if (ITALIAN_SIGNAL.test(blob)) score += 8;
  } else if (lang === "en") {
    if (audioHint === "en") score += 28;
    else if (audioHint === "it") score -= 18;
    if (textHint === "en") score += 16;
    else if (textHint === "it") score -= 10;
  }

  if (/completo|full course|from scratch|principiante|beginner|dal zero|playlist|corso completo/.test(blob))
    score += 10;
  if (/official|documentazione|docs|mdn|handbook|wikipedia/.test(blob))
    score += 8;

  // Prefer mid-length lessons over 30s shorts / 8h dumps when scoring singles
  if (hit.durationSeconds) {
    if (hit.durationSeconds < 90) score -= 25;
    if (hit.durationSeconds > 60 && hit.durationSeconds < 2400) score += 6;
    if (hit.durationSeconds > 4 * 3600) score -= 8; // mega dumps less useful as single lessons
  }

  return score;
}

export function scorePlaylist(
  pl: Omit<PlaylistHit, "episodes" | "score"> & { episodes?: PlaylistEpisode[] },
  lang: StudyLanguage,
  topicTokens: string[],
  preferredTeacher = ""
): number {
  const relevance =
    pl.topicRelevance ??
    topicRelevanceScore(pl.title, pl.snippet, topicTokens);
  if (!topicPasses(relevance, topicTokens)) return -1000;

  let score = 30 + Math.round(relevance * 90);
  const blob = `${pl.title} ${pl.snippet}`.toLowerCase();
  const textHint =
    pl.languageHint || inferLanguageFromText(pl.title, pl.snippet);

  if (lang === "it") {
    if (textHint === "it") score += 20;
    if (textHint === "en") score -= 10;
    if (ITALIAN_SIGNAL.test(blob)) score += 10;
  } else if (lang === "en") {
    if (textHint === "en") score += 18;
    if (textHint === "it") score -= 8;
  }

  if (/corso|course|completo|complete|playlist|serie|series|lezioni|lessons/.test(blob))
    score += 14;
  if ((pl.itemCount || 0) >= 5) score += 12;
  if ((pl.itemCount || 0) >= 10) score += 8;
  if ((pl.episodes?.length || 0) >= 4) score += 15;

  score += teacherMatchScore(pl.channelTitle, preferredTeacher) * 45;

  // Episode coherence: reward playlists whose episodes stay on-topic
  if (pl.episodes?.length) {
    const epScores = pl.episodes.map((ep) =>
      topicRelevanceScore(ep.title, "", topicTokens)
    );
    const avg = epScores.reduce((a, b) => a + b, 0) / epScores.length;
    const onTopicShare =
      epScores.filter((s) => topicPasses(s, topicTokens)).length /
      epScores.length;
    score += Math.round(avg * 25);
    score += Math.round(onTopicShare * 20);
    if (onTopicShare < 0.5) score -= 40;
  }

  return score;
}

/** 0–1 how well a channel/teacher name matches the user preference. */
export function teacherMatchScore(
  channelTitle: string | null | undefined,
  preferredTeacher: string
): number {
  const pref = preferredTeacher.trim().toLowerCase();
  if (!pref || !channelTitle?.trim()) return 0;
  const ch = channelTitle.trim().toLowerCase();
  if (ch === pref) return 1;
  if (ch.includes(pref) || pref.includes(ch)) return 0.85;
  const prefParts = pref.split(/\s+/).filter((p) => p.length > 2);
  if (!prefParts.length) return 0;
  const hits = prefParts.filter((p) => ch.includes(p)).length;
  return hits / prefParts.length;
}

/** Prefer matching language without wiping on-topic results. */
export function preferLanguage(hits: SearchHit[], lang: StudyLanguage): SearchHit[] {
  if (lang === "mix" || hits.length <= 3) return hits;

  const matching = hits.filter((h) => {
    const audio = normalizeLangCode(h.defaultAudioLanguage);
    const text =
      h.languageHint || inferLanguageFromText(h.title, h.snippet);
    if (lang === "it") {
      if (audio === "en") return false;
      if (audio === "it" || text === "it") return true;
      return text !== "en"; // keep unknown
    }
    if (lang === "en") {
      if (audio === "it") return false;
      if (audio === "en" || text === "en") return true;
      return text !== "it";
    }
    return true;
  });

  // Keep preferred set if we still have a decent pool
  if (matching.length >= Math.min(4, hits.length)) return matching;
  return hits;
}

export function dedupeHits(hits: SearchHit[]): SearchHit[] {
  const seen = new Set<string>();
  const out: SearchHit[] = [];
  for (const h of hits) {
    const key = h.youtubeId || h.url;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(h);
  }
  return out;
}

export function rankHits(
  hits: SearchHit[],
  lang: StudyLanguage,
  topicTokens: string[]
): SearchHit[] {
  return hits
    .map((h) => {
      const topicRel =
        h.topicRelevance ??
        topicRelevanceScore(h.title, h.snippet, topicTokens);
      return {
        ...h,
        topicRelevance: topicRel,
        languageHint:
          h.languageHint || inferLanguageFromText(h.title, h.snippet),
        score: scoreHit({ ...h, topicRelevance: topicRel }, lang, topicTokens),
      };
    })
    .filter((h) => (h.score ?? 0) > 0)
    .sort((a, b) => (b.score ?? 0) - (a.score ?? 0))
    .slice(0, 12);
}
