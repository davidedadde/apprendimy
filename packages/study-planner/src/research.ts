import {
  dedupeHits,
  extractTopicCore,
  scorePlaylist,
  teacherMatchScore,
  topicRelevanceScore,
} from "./ranking.ts";
import type { ResearchBundle, SearchHit, StudyLanguage } from "./types.ts";
import { searchWeb } from "./web.ts";
import {
  fetchPlaylistEpisodes,
  searchYouTubePlaylists,
  searchYouTubeVideos,
  type YouTubeClient,
} from "./youtube.ts";

export type ResearcherOptions = {
  /** YouTube Data API v3 key. Without it, no videos are returned. */
  youtubeApiKey?: string;
  /** Tavily key. Without it, web results are links to generic search pages. */
  tavilyApiKey?: string;
  /** Custom `fetch`, for example to add caching. */
  fetch?: typeof fetch;
  /** Called when a search provider fails. The search continues without it. */
  onWarning?: (message: string) => void;
};

export type ResearchRequest = {
  topic: string;
  language: StudyLanguage;
  /** Teacher or channel name to prefer. */
  preferredTeacher?: string;
};

export type Researcher = {
  research(request: ResearchRequest): Promise<ResearchBundle>;
  searchVideos(query: string, language: StudyLanguage): Promise<SearchHit[]>;
};

/** Finds and ranks free material. Video IDs always come from the YouTube API. */
export function createResearcher(options: ResearcherOptions = {}): Researcher {
  const baseFetch = options.fetch ?? globalThis.fetch;
  const safeFetch: typeof fetch = async (input, init) => {
    // Only the host is reported: the full URL contains the API key.
    const host = new URL(input instanceof Request ? input.url : input).host;
    try {
      const res = await baseFetch(input, init);
      if (!res.ok) options.onWarning?.(`${host} responded with ${res.status}`);
      return res;
    } catch {
      options.onWarning?.(`${host} could not be reached`);
      return Response.error();
    }
  };

  const yt: YouTubeClient | null = options.youtubeApiKey
    ? { apiKey: options.youtubeApiKey, fetch: safeFetch }
    : null;
  const web = { apiKey: options.tavilyApiKey, fetch: safeFetch };

  async function research(request: ResearchRequest): Promise<ResearchBundle> {
    const lang = request.language;
    const { topic, topicCore, topicTokens } = extractTopicCore(request.topic);
    const preferredTeacher = request.preferredTeacher?.trim() || "";

    const [webHits, videos, playlists] = await Promise.all([
      searchWeb(web, topicCore, lang, topicTokens),
      yt
        ? searchYouTubeVideos(yt, topicCore, lang, topicTokens, preferredTeacher)
        : [],
      yt
        ? searchYouTubePlaylists(
            yt,
            topicCore,
            lang,
            topicTokens,
            preferredTeacher
          )
        : [],
    ]);

    // Expand top playlists into ordered episodes
    let expanded = playlists;
    if (yt && playlists.length) {
      expanded = await Promise.all(
        playlists.slice(0, 4).map(async (pl) => {
          const episodes = await fetchPlaylistEpisodes(pl.playlistId, yt, {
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
        snippet: "",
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
      web: webHits,
    };
  }

  return {
    research,
    async searchVideos(query, language) {
      if (!yt) return [];
      const { topicCore, topicTokens } = extractTopicCore(query);
      return searchYouTubeVideos(yt, topicCore, language, topicTokens);
    },
  };
}
