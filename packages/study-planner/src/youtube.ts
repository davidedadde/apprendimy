import {
  dedupeHits,
  inferLanguageFromText,
  JUNK_VIDEO,
  normalizeLangCode,
  preferLanguage,
  rankHits,
  rejectConflictingTopics,
  scorePlaylist,
  teacherMatchScore,
  topicPasses,
  topicRelevanceScore,
} from "./ranking.ts";
import type {
  PlaylistEpisode,
  PlaylistHit,
  SearchHit,
  StudyLanguage,
} from "./types.ts";

export type YouTubeClient = { apiKey: string; fetch: typeof fetch };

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

export async function searchYouTubeVideos(
  yt: YouTubeClient,
  topicCore: string,
  lang: StudyLanguage,
  topicTokens: string[],
  preferredTeacher = ""
): Promise<SearchHit[]> {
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
      ytSearch(q, lang, yt)
    )
  );
  const merged = dedupeHits(batches.flat());
  const enriched = await enrichYouTubeMetadata(merged, yt);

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

export async function searchYouTubePlaylists(
  yt: YouTubeClient,
  topicCore: string,
  lang: StudyLanguage,
  topicTokens: string[],
  preferredTeacher = ""
): Promise<PlaylistHit[]> {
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
      ytSearchPlaylists(q, lang, yt)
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
  lang: StudyLanguage,
  yt: YouTubeClient
): Promise<SearchHit[]> {
  const bits = langQueryBits(lang);
  const params = new URLSearchParams({
    part: "snippet",
    type: "video",
    maxResults: "10",
    q: `${q} -udemy -paid`,
    key: yt.apiKey,
    relevanceLanguage: bits.relevanceLanguage,
    regionCode: bits.regionCode,
    hl: bits.hl,
    videoEmbeddable: "true",
    safeSearch: "moderate",
  });

  const res = await yt.fetch(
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
  yt: YouTubeClient
): Promise<PlaylistHit[]> {
  const bits = langQueryBits(lang);
  const params = new URLSearchParams({
    part: "snippet",
    type: "playlist",
    maxResults: "8",
    q: `${q} -udemy -paid`,
    key: yt.apiKey,
    relevanceLanguage: bits.relevanceLanguage,
    regionCode: bits.regionCode,
    hl: bits.hl,
    safeSearch: "moderate",
  });

  const res = await yt.fetch(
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

export async function fetchPlaylistEpisodes(
  playlistId: string,
  yt: YouTubeClient,
  opts: { lang: StudyLanguage; topicTokens: string[]; max: number }
): Promise<PlaylistEpisode[]> {
  const params = new URLSearchParams({
    part: "snippet,contentDetails",
    playlistId,
    maxResults: String(Math.min(opts.max, 25)),
    key: yt.apiKey,
  });

  const res = await yt.fetch(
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
  const enriched = await enrichEpisodeMetadata(raw, yt);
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
  yt: YouTubeClient
): Promise<PlaylistEpisode[]> {
  const ids = episodes.map((e) => e.youtubeId).filter(Boolean);
  if (!ids.length) return episodes;

  const params = new URLSearchParams({
    part: "snippet,contentDetails",
    id: ids.slice(0, 25).join(","),
    key: yt.apiKey,
  });
  const res = await yt.fetch(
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
  yt: YouTubeClient
): Promise<SearchHit[]> {
  const ids = hits
    .map((h) => h.youtubeId)
    .filter((id): id is string => Boolean(id));
  if (!ids.length) return hits;

  const params = new URLSearchParams({
    part: "snippet,contentDetails",
    id: ids.slice(0, 25).join(","),
    key: yt.apiKey,
  });

  const res = await yt.fetch(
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
