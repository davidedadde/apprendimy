import {
  inferLanguageFromText,
  PAYWALL,
  rankHits,
  topicRelevanceScore,
} from "./ranking.ts";
import type { SearchHit, StudyLanguage } from "./types.ts";

export async function searchWeb(
  client: { apiKey?: string; fetch: typeof fetch },
  query: string,
  lang: StudyLanguage,
  topicTokens: string[]
): Promise<SearchHit[]> {
  const langFilter =
    lang === "it"
      ? "guida OR tutorial OR documentazione"
      : lang === "en"
        ? "tutorial OR documentation OR guide"
        : "tutorial OR guida OR documentation";

  if (!client.apiKey) {
    return rankHits(searchPageLinks(query, lang), lang, topicTokens);
  }

  const res = await client.fetch("https://api.tavily.com/search", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      api_key: client.apiKey,
      query: `${query} ${langFilter} free -udemy -coursera -skillshare`,
      search_depth: "advanced",
      include_answer: false,
      max_results: 10,
    }),
  });

  if (!res.ok) return rankHits(searchPageLinks(query, lang), lang, topicTokens);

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

/** Generic search pages, used when no web search provider answers. */
function searchPageLinks(query: string, lang: StudyLanguage): SearchHit[] {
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
