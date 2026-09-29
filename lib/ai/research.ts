/**
 * Pro research pipeline for Apprendimy.
 *
 * Priority:
 * 1) Topic fidelity (never return an unrelated subject)
 * 2) Playlist courses with ordered episodes when they match
 * 3) Language preference (boost, don't replace topic with wrong subject)
 * 4) Free / embeddable quality signals
 *
 * NEVER invent YouTube IDs. No hardcoded JavaScript demo videos for other topics.
 */

export type SearchHit = {
  title: string;
  url: string;
  snippet: string;
  source: "web" | "youtube";
  youtubeId?: string;
  durationSeconds?: number;
  score?: number;
  languageHint?: "it" | "en" | "unknown";
  defaultAudioLanguage?: string;
  channelTitle?: string;
  topicRelevance?: number;
  playlistId?: string;
  playlistPosition?: number;
};

export type PlaylistEpisode = {
  youtubeId: string;
  title: string;
  url: string;
  position: number;
  durationSeconds?: number;
  languageHint?: "it" | "en" | "unknown";
  defaultAudioLanguage?: string;
  channelTitle?: string;
};

export type PlaylistHit = {
  playlistId: string;
  title: string;
  url: string;
  snippet: string;
  channelTitle?: string;
  itemCount?: number;
  score?: number;
  languageHint?: "it" | "en" | "unknown";
  topicRelevance?: number;
  episodes: PlaylistEpisode[];
};

export type StudyLanguage = "it" | "en" | "mix";

export type ResearchBundle = {
  topic: string;
  topicCore: string;
  topicTokens: string[];
  language: StudyLanguage;
  strategy: "playlist" | "videos" | "mixed" | "web_only";
  playlists: PlaylistHit[];
  videos: SearchHit[];
  web: SearchHit[];
};

const PAYWALL =
  /udemy|coursera|skillshare|pluralsight|linkedin\.com\/learning|masterclass|domestika|paid|subscribe|premium/i;

const TRUSTED_DOCS =
  /developer\.mozilla\.org|freecodecamp\.org|w3schools\.com|docs\.|github\.com|wikipedia\.org|khanacademy|mit\.edu|stanford\.edu|html\.it|youtube\.com|youtu\.be/i;

const ITALIAN_SIGNAL =
  /[àèéìòù]|\bin italiano\b|\bitaliano\b|\blezione\b|\bcorso\b|\bspiegazione\b|\bguida\b|\bprincipianti\b|\bdal zero\b/;
const STRONG_ENGLISH =
  /\b(how to|full course|crash course|for beginners|learn .+ in|complete course|tutorial|explained|walkthrough|step by step|getting started)\b/i;

const JUNK_VIDEO =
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

/** Prefer explicit `lingua:` from structured intake; never confuse media "mix". */
export function detectLanguageFromIntake(intakeText: string): StudyLanguage {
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

function normalizeLangCode(code?: string | null): "it" | "en" | "unknown" {
  if (!code) return "unknown";
  const c = code.toLowerCase();
  if (c.startsWith("it")) return "it";
  if (c.startsWith("en")) return "en";
  return "unknown";
}

function inferLanguageFromText(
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

function topicPasses(relevance: number, tokens: string[]): boolean {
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

function langQueryBits(lang: StudyLanguage) {
  if (lang === "en") {
    return {
      suffix: "tutorial course",
      relevanceLanguage: "en",
      regionCode: "US",
      hl: "en",
    };
  }
  if (lang === "mix") {
    return {
      suffix: "tutorial course corso",
      relevanceLanguage: "en",
      regionCode: "US",
      hl: "en",
    };
  }
  return {
    suffix: "corso tutorial",
    relevanceLanguage: "it",
    regionCode: "IT",
    hl: "it",
  };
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

function scorePlaylist(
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

/** Main entry — used by plan generation. */
export async function gatherResearch(
  rawTopic: string,
  lang: StudyLanguage = "it",
  opts?: { preferredTeacher?: string }
): Promise<ResearchBundle> {
  const { topic, topicCore, topicTokens } = extractTopicCore(rawTopic);
  const preferredTeacher = opts?.preferredTeacher?.trim() || "";

  const [web, videos, playlists] = await Promise.all([
    searchWeb(topicCore, lang, topicTokens),
    searchYouTubeVideos(topicCore, lang, topicTokens, preferredTeacher),
    searchYouTubePlaylists(topicCore, lang, topicTokens, preferredTeacher),
  ]);

  // Expand top playlists into ordered episodes
  const key = process.env.YOUTUBE_API_KEY;
  let expanded = playlists;
  if (key && playlists.length) {
    expanded = await Promise.all(
      playlists.slice(0, 4).map(async (pl) => {
        const episodes = await fetchPlaylistEpisodes(pl.playlistId, key, {
          lang,
          topicTokens,
          max: 20,
        });
        const scored = {
          ...pl,
          episodes,
          itemCount: episodes.length || pl.itemCount,
        };
        return {
          ...scored,
          score: scorePlaylist(scored, lang, topicTokens, preferredTeacher),
        };
      })
    );
    expanded = expanded
      .filter((p) => (p.score ?? 0) > 0 && p.episodes.length >= 3)
      .sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
  }

  // Soft-boost videos matching preferred teacher/channel
  let rankedVideos = videos;
  if (preferredTeacher) {
    rankedVideos = [...videos].sort((a, b) => {
      const am = teacherMatchScore(a.channelTitle, preferredTeacher);
      const bm = teacherMatchScore(b.channelTitle, preferredTeacher);
      if (bm !== am) return bm - am;
      return (b.score ?? 0) - (a.score ?? 0);
    });
  }

  const bestPlaylist = expanded[0];
  const coherence =
    bestPlaylist && bestPlaylist.episodes.length
      ? bestPlaylist.episodes.filter(
          (ep) =>
            topicRelevanceScore(ep.title, "", topicTokens) >= 0.2 ||
            /^(parte|part|lezione|lesson|ep\.?|#?\d+)\b/i.test(ep.title)
        ).length / bestPlaylist.episodes.length
      : 0;

  const playlistStrong =
    bestPlaylist &&
    (bestPlaylist.score ?? 0) >= 70 &&
    bestPlaylist.episodes.length >= 4 &&
    coherence >= 0.55 &&
    (bestPlaylist.topicRelevance ?? 0) >=
      (topicTokens.length <= 1 ? 1 : 0.45);

  let strategy: ResearchBundle["strategy"] = "web_only";
  if (playlistStrong) strategy = "playlist";
  else if (rankedVideos.length && expanded.length) strategy = "mixed";
  else if (rankedVideos.length) strategy = "videos";
  else if (expanded.length) strategy = "playlist";

  // If playlist wins, also expose episodes as ordered video hits for consumers
  let finalVideos = rankedVideos;
  if (strategy === "playlist" && bestPlaylist) {
    const fromPl: SearchHit[] = bestPlaylist.episodes.map((ep) => ({
      title: ep.title,
      url: ep.url,
      snippet: `Episodio ${ep.position + 1} della playlist “${bestPlaylist.title}”`,
      source: "youtube" as const,
      youtubeId: ep.youtubeId,
      durationSeconds: ep.durationSeconds,
      languageHint: ep.languageHint,
      defaultAudioLanguage: ep.defaultAudioLanguage,
      channelTitle: ep.channelTitle || bestPlaylist.channelTitle,
      topicRelevance: bestPlaylist.topicRelevance,
      playlistId: bestPlaylist.playlistId,
      playlistPosition: ep.position,
      score: 90 - ep.position, // preserve order
    }));
    finalVideos = dedupeHits([...fromPl, ...rankedVideos]).slice(0, 16);
  }

  return {
    topic,
    topicCore,
    topicTokens,
    language: lang,
    strategy,
    playlists: expanded.slice(0, 3),
    videos: finalVideos,
    web,
  };
}

export async function searchWeb(
  query: string,
  lang: StudyLanguage = "it",
  topicTokens: string[] = extractTopicCore(query).topicTokens
): Promise<SearchHit[]> {
  const key = process.env.TAVILY_API_KEY;
  const langFilter =
    lang === "it"
      ? "guida OR tutorial OR documentazione"
      : lang === "en"
        ? "tutorial OR documentation OR guide"
        : "tutorial OR guida OR documentation";

  if (!key) {
    return rankHits(demoWebResults(query, lang), lang, topicTokens);
  }

  const res = await fetch("https://api.tavily.com/search", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      api_key: key,
      query: `${query} ${langFilter} free -udemy -coursera -skillshare`,
      search_depth: "advanced",
      include_answer: false,
      max_results: 10,
    }),
  });

  if (!res.ok) return rankHits(demoWebResults(query, lang), lang, topicTokens);

  const data = (await res.json()) as {
    results?: { title: string; url: string; content: string }[];
  };

  const hits: SearchHit[] = (data.results || [])
    .filter((r) => !PAYWALL.test(r.url))
    .map((r) => ({
      title: r.title,
      url: r.url,
      snippet: r.content?.slice(0, 280) || "",
      source: "web" as const,
      languageHint: inferLanguageFromText(r.title, r.content || ""),
      topicRelevance: topicRelevanceScore(r.title, r.content || "", topicTokens),
    }));

  return rankHits(hits, lang, topicTokens);
}

/** Backward-compatible video search used by tutor + plans. */
export async function searchYouTube(
  query: string,
  lang: StudyLanguage = "it"
): Promise<SearchHit[]> {
  const { topicCore, topicTokens } = extractTopicCore(query);
  return searchYouTubeVideos(topicCore, lang, topicTokens);
}

async function searchYouTubeVideos(
  topicCore: string,
  lang: StudyLanguage,
  topicTokens: string[],
  preferredTeacher = ""
): Promise<SearchHit[]> {
  const key = process.env.YOUTUBE_API_KEY;
  if (!key) return []; // never invent IDs

  const bits = langQueryBits(lang);
  const queries =
    lang === "it"
      ? [
          `${topicCore} ${bits.suffix}`,
          `${topicCore} corso completo`,
          `${topicCore} lezione`,
        ]
      : lang === "en"
        ? [
            `${topicCore} ${bits.suffix}`,
            `${topicCore} full course`,
            `${topicCore} tutorial`,
          ]
        : [`${topicCore} tutorial`, `${topicCore} corso`, `${topicCore} course`];

  if (preferredTeacher) {
    queries.unshift(
      `${topicCore} ${preferredTeacher}`,
      `${preferredTeacher} ${topicCore} ${lang === "it" ? "corso" : "course"}`
    );
  }

  // For mix: also search the other language
  if (lang === "mix") {
    queries.push(`${topicCore} corso completo`, `${topicCore} full course`);
  }

  const batches = await Promise.all(
    queries.slice(0, preferredTeacher ? 5 : lang === "mix" ? 4 : 3).map((q) =>
      ytSearch(q, "video", lang, key)
    )
  );
  const merged = dedupeHits(batches.flat());
  const enriched = await enrichYouTubeMetadata(merged, key);

  const withTopic = enriched.map((h) => ({
    ...h,
    topicRelevance: topicRelevanceScore(h.title, h.snippet, topicTokens),
    score:
      (h.score ?? 0) +
      teacherMatchScore(h.channelTitle, preferredTeacher) * 40,
  }));

  const onTopic = withTopic.filter((h) =>
    topicPasses(h.topicRelevance ?? 0, topicTokens)
  );
  const preferred = preferLanguage(onTopic, lang);
  return rankHits(preferred, lang, topicTokens).slice(0, 12);
}

async function searchYouTubePlaylists(
  topicCore: string,
  lang: StudyLanguage,
  topicTokens: string[],
  preferredTeacher = ""
): Promise<PlaylistHit[]> {
  const key = process.env.YOUTUBE_API_KEY;
  if (!key) return [];

  const queries =
    lang === "it"
      ? [
          `${topicCore} corso completo playlist`,
          `${topicCore} corso playlist`,
          `${topicCore} lezioni`,
        ]
      : [
          `${topicCore} full course playlist`,
          `${topicCore} course playlist`,
          `${topicCore} tutorial series`,
        ];

  if (preferredTeacher) {
    queries.unshift(
      `${preferredTeacher} ${topicCore} playlist`,
      `${topicCore} ${preferredTeacher} corso`
    );
  }

  const batches = await Promise.all(
    queries.slice(0, preferredTeacher ? 3 : 2).map((q) =>
      ytSearchPlaylists(q, lang, key)
    )
  );

  const seen = new Set<string>();
  const unique: PlaylistHit[] = [];
  for (const pl of batches.flat()) {
    if (seen.has(pl.playlistId)) continue;
    seen.add(pl.playlistId);
    const topicRel = topicRelevanceScore(pl.title, pl.snippet, topicTokens);
    if (!topicPasses(topicRel, topicTokens)) continue;
    unique.push({
      ...pl,
      topicRelevance: topicRel,
      languageHint: inferLanguageFromText(pl.title, pl.snippet),
      score: scorePlaylist(
        { ...pl, topicRelevance: topicRel },
        lang,
        topicTokens,
        preferredTeacher
      ),
      episodes: [],
    });
  }

  return unique
    .filter((p) => (p.score ?? 0) > 0)
    .sort((a, b) => (b.score ?? 0) - (a.score ?? 0))
    .slice(0, 6);
}

async function ytSearch(
  q: string,
  type: "video",
  lang: StudyLanguage,
  key: string
): Promise<SearchHit[]> {
  const bits = langQueryBits(lang);
  const params = new URLSearchParams({
    part: "snippet",
    type,
    maxResults: "10",
    q: `${q} -udemy -paid`,
    key,
    relevanceLanguage: bits.relevanceLanguage,
    regionCode: bits.regionCode,
    hl: bits.hl,
    videoEmbeddable: "true",
    safeSearch: "moderate",
  });

  const res = await fetch(
    `https://www.googleapis.com/youtube/v3/search?${params.toString()}`
  );
  if (!res.ok) return [];

  const data = (await res.json()) as {
    items?: {
      id: { videoId?: string };
      snippet: {
        title: string;
        description: string;
        channelTitle?: string;
        defaultAudioLanguage?: string;
        defaultLanguage?: string;
      };
    }[];
  };

  return (data.items || [])
    .filter((item) => item.id.videoId)
    .map((item) => {
      const audio =
        item.snippet.defaultAudioLanguage || item.snippet.defaultLanguage;
      return {
        title: item.snippet.title,
        url: `https://www.youtube.com/watch?v=${item.id.videoId}`,
        snippet: item.snippet.description?.slice(0, 280) || "",
        source: "youtube" as const,
        youtubeId: item.id.videoId!,
        channelTitle: item.snippet.channelTitle,
        defaultAudioLanguage: audio,
        languageHint: audio
          ? normalizeLangCode(audio)
          : inferLanguageFromText(
              item.snippet.title,
              item.snippet.description || ""
            ),
      };
    });
}

async function ytSearchPlaylists(
  q: string,
  lang: StudyLanguage,
  key: string
): Promise<PlaylistHit[]> {
  const bits = langQueryBits(lang);
  const params = new URLSearchParams({
    part: "snippet",
    type: "playlist",
    maxResults: "8",
    q: `${q} -udemy -paid`,
    key,
    relevanceLanguage: bits.relevanceLanguage,
    regionCode: bits.regionCode,
    hl: bits.hl,
    safeSearch: "moderate",
  });

  const res = await fetch(
    `https://www.googleapis.com/youtube/v3/search?${params.toString()}`
  );
  if (!res.ok) return [];

  const data = (await res.json()) as {
    items?: {
      id: { playlistId?: string };
      snippet: {
        title: string;
        description: string;
        channelTitle?: string;
      };
    }[];
  };

  return (data.items || [])
    .filter((item) => item.id.playlistId)
    .map((item) => ({
      playlistId: item.id.playlistId!,
      title: item.snippet.title,
      url: `https://www.youtube.com/playlist?list=${item.id.playlistId}`,
      snippet: item.snippet.description?.slice(0, 280) || "",
      channelTitle: item.snippet.channelTitle,
      languageHint: inferLanguageFromText(
        item.snippet.title,
        item.snippet.description || ""
      ),
      episodes: [],
    }));
}

async function fetchPlaylistEpisodes(
  playlistId: string,
  key: string,
  opts: { lang: StudyLanguage; topicTokens: string[]; max: number }
): Promise<PlaylistEpisode[]> {
  const params = new URLSearchParams({
    part: "snippet,contentDetails",
    playlistId,
    maxResults: String(Math.min(opts.max, 25)),
    key,
  });

  const res = await fetch(
    `https://www.googleapis.com/youtube/v3/playlistItems?${params.toString()}`
  );
  if (!res.ok) return [];

  const data = (await res.json()) as {
    items?: {
      snippet: {
        title: string;
        description?: string;
        position: number;
        channelTitle?: string;
        resourceId?: { videoId?: string };
      };
      contentDetails?: { videoId?: string };
    }[];
  };

  const raw: PlaylistEpisode[] = [];
  for (const item of data.items || []) {
    const youtubeId =
      item.contentDetails?.videoId || item.snippet.resourceId?.videoId;
    if (!youtubeId) continue;
    // Skip deleted / private placeholders
    if (/^private video$|^deleted video$/i.test(item.snippet.title)) continue;
    raw.push({
      youtubeId,
      title: item.snippet.title,
      url: `https://www.youtube.com/watch?v=${youtubeId}&list=${playlistId}`,
      position: item.snippet.position ?? raw.length,
      channelTitle: item.snippet.channelTitle,
      languageHint: inferLanguageFromText(
        item.snippet.title,
        item.snippet.description || ""
      ),
    });
  }

  // Enrich durations + audio language
  const enriched = await enrichEpisodeMetadata(raw, key);
  return enriched
    .filter((ep) => {
      if (JUNK_VIDEO.test(ep.title)) return false;
      if (ep.durationSeconds != null && ep.durationSeconds < 75) return false;
      if (!opts.topicTokens.length) return true;
      const rel = topicRelevanceScore(ep.title, "", opts.topicTokens);
      // Keep intro/setup episodes even if weakly titled, if not conflicting
      if (rejectConflictingTopics(ep.title, "", opts.topicTokens)) return false;
      if (rel >= 0.2) return true;
      // Allow numbered parts of a course series without topic words in every title
      if (/^(parte|part|lezione|lesson|ep\.?|episodio|#?\d+)\b/i.test(ep.title))
        return true;
      return false;
    })
    .sort((a, b) => a.position - b.position)
    .slice(0, opts.max);
}

async function enrichEpisodeMetadata(
  episodes: PlaylistEpisode[],
  key: string
): Promise<PlaylistEpisode[]> {
  const ids = episodes.map((e) => e.youtubeId).filter(Boolean);
  if (!ids.length) return episodes;

  const params = new URLSearchParams({
    part: "snippet,contentDetails",
    id: ids.slice(0, 25).join(","),
    key,
  });
  const res = await fetch(
    `https://www.googleapis.com/youtube/v3/videos?${params.toString()}`
  );
  if (!res.ok) return episodes;

  const data = (await res.json()) as {
    items?: {
      id: string;
      snippet: {
        title?: string;
        defaultAudioLanguage?: string;
        defaultLanguage?: string;
        channelTitle?: string;
      };
      contentDetails?: { duration?: string };
    }[];
  };
  const byId = new Map((data.items || []).map((i) => [i.id, i]));

  return episodes.map((ep) => {
    const meta = byId.get(ep.youtubeId);
    if (!meta) return ep;
    const audio =
      meta.snippet.defaultAudioLanguage || meta.snippet.defaultLanguage;
    return {
      ...ep,
      title: meta.snippet.title || ep.title,
      channelTitle: meta.snippet.channelTitle || ep.channelTitle,
      defaultAudioLanguage: audio,
      languageHint: audio ? normalizeLangCode(audio) : ep.languageHint,
      durationSeconds: parseIsoDuration(meta.contentDetails?.duration),
    };
  });
}

async function enrichYouTubeMetadata(
  hits: SearchHit[],
  key: string
): Promise<SearchHit[]> {
  const ids = hits
    .map((h) => h.youtubeId)
    .filter((id): id is string => Boolean(id));
  if (!ids.length) return hits;

  const params = new URLSearchParams({
    part: "snippet,contentDetails",
    id: ids.slice(0, 25).join(","),
    key,
  });

  const res = await fetch(
    `https://www.googleapis.com/youtube/v3/videos?${params.toString()}`
  );
  if (!res.ok) return hits;

  const data = (await res.json()) as {
    items?: {
      id: string;
      snippet: {
        title?: string;
        description?: string;
        channelTitle?: string;
        defaultAudioLanguage?: string;
        defaultLanguage?: string;
      };
      contentDetails?: { duration?: string };
    }[];
  };

  const byId = new Map((data.items || []).map((item) => [item.id, item]));

  return hits.map((hit) => {
    if (!hit.youtubeId) return hit;
    const meta = byId.get(hit.youtubeId);
    if (!meta) return hit;
    const audio =
      meta.snippet.defaultAudioLanguage ||
      meta.snippet.defaultLanguage ||
      hit.defaultAudioLanguage;
    const title = meta.snippet.title || hit.title;
    const snippet = meta.snippet.description?.slice(0, 280) || hit.snippet;
    return {
      ...hit,
      title,
      snippet,
      channelTitle: meta.snippet.channelTitle || hit.channelTitle,
      defaultAudioLanguage: audio,
      languageHint: audio
        ? normalizeLangCode(audio)
        : inferLanguageFromText(title, snippet),
      durationSeconds:
        parseIsoDuration(meta.contentDetails?.duration) ?? hit.durationSeconds,
    };
  });
}

function parseIsoDuration(iso?: string): number | undefined {
  if (!iso) return undefined;
  const m = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!m) return undefined;
  return (
    Number(m[1] || 0) * 3600 + Number(m[2] || 0) * 60 + Number(m[3] || 0)
  );
}

/** Prefer matching language without wiping on-topic results. */
function preferLanguage(hits: SearchHit[], lang: StudyLanguage): SearchHit[] {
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

function dedupeHits(hits: SearchHit[]): SearchHit[] {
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

function rankHits(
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

function demoWebResults(query: string, lang: StudyLanguage): SearchHit[] {
  const q = encodeURIComponent(query);
  if (lang === "en") {
    return [
      {
        title: `Search docs — ${query}`,
        url: `https://www.google.com/search?q=${q}+tutorial+documentation`,
        snippet: "Find free documentation and tutorials.",
        source: "web",
        languageHint: "en",
        topicRelevance: 1,
      },
      {
        title: `Wikipedia — ${query}`,
        url: `https://en.wikipedia.org/wiki/Special:Search?search=${q}`,
        snippet: "Encyclopedia overview.",
        source: "web",
        languageHint: "en",
        topicRelevance: 1,
      },
    ];
  }
  return [
    {
      title: `Cerca guide — ${query}`,
      url: `https://www.google.com/search?q=${q}+corso+tutorial+guida`,
      snippet: "Trova documentazione e tutorial gratuiti.",
      source: "web",
      languageHint: "it",
      topicRelevance: 1,
    },
    {
      title: `Wikipedia IT — ${query}`,
      url: `https://it.wikipedia.org/wiki/Special:Search?search=${q}`,
      snippet: "Panoramica enciclopedica in italiano.",
      source: "web",
      languageHint: "it",
      topicRelevance: 1,
    },
  ];
}
