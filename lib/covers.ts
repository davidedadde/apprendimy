import { generateWithFallback } from "@/lib/ai/prompts";

const FALLBACK_COVERS = [
  "https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=1200&q=80",
  "https://images.unsplash.com/photo-1517694712202-14dd9538aa97?auto=format&fit=crop&w=1200&q=80",
  "https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=1200&q=80",
  "https://images.unsplash.com/photo-1522202176988-66273c2fd55f?auto=format&fit=crop&w=1200&q=80",
  "https://images.unsplash.com/photo-1454165804606-c3d57bc86b40?auto=format&fit=crop&w=1200&q=80",
  "https://images.unsplash.com/photo-1434030216411-0b793f4b4173?auto=format&fit=crop&w=1200&q=80",
];

export function youtubeCover(youtubeId: string) {
  return `https://i.ytimg.com/vi/${youtubeId}/hqdefault.jpg`;
}

export function listCoverPresets() {
  return FALLBACK_COVERS;
}

export function pickCoverPreset(seed: string) {
  return hashPick(seed);
}

function hashPick(seed: string) {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return FALLBACK_COVERS[h % FALLBACK_COVERS.length];
}

function topicKeywords(title: string, summary?: string | null) {
  const raw = `${title} ${summary || ""}`
    .toLowerCase()
    .replace(/[^a-zàèéìòù0-9\s]/gi, " ")
    .split(/\s+/)
    .filter((w) => w.length > 3)
    .filter(
      (w) =>
        ![
          "percorso",
          "studio",
          "piano",
          "veloce",
          "bilanciato",
          "approfondito",
          "corso",
          "gratis",
          "free",
          "oggi",
          "vorrei",
          "studiare",
        ].includes(w)
    );
  return [...new Set(raw)].slice(0, 4);
}

async function aiCoverQuery(
  userId: string,
  title: string,
  summary?: string | null
): Promise<string> {
  try {
    const { text } = await generateWithFallback(userId, {
      system:
        "Return ONLY 3-5 English image search keywords for a premium study-course cover photo. No punctuation, no quotes.",
      prompt: `Course title: ${title}\nSummary: ${summary || ""}`,
    });
    return text
      .replace(/["'`]/g, "")
      .split(/[,\n]+|\s{2,}/)
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 5)
      .join(" ");
  } catch {
    return topicKeywords(title, summary).join(" ") || "learning study desk";
  }
}

async function openverseCover(query: string): Promise<string | null> {
  try {
    const url = new URL("https://api.openverse.org/v1/images/");
    url.searchParams.set("q", query || "study learning");
    url.searchParams.set("page_size", "8");
    url.searchParams.set("license", "cc0,pdm,by");
    const res = await fetch(url.toString(), {
      headers: { "User-Agent": "Apprendimy/1.0" },
      cache: "force-cache",
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      results?: { url?: string; thumbnail?: string }[];
    };
    const hit = (data.results || []).find((r) => r.url || r.thumbnail);
    return hit?.url || hit?.thumbnail || null;
  } catch {
    return null;
  }
}

/**
 * Resolve a cover image for a study plan.
 * Priority: YouTube thumb → AI keywords + Openverse → curated fallback.
 */
export async function resolveCoverUrl(opts: {
  userId: string;
  title: string;
  summary?: string | null;
  youtubeId?: string | null;
}): Promise<string> {
  if (opts.youtubeId) {
    return youtubeCover(opts.youtubeId);
  }

  const query = await aiCoverQuery(opts.userId, opts.title, opts.summary);
  const fromOpenverse = await openverseCover(query);
  if (fromOpenverse) return fromOpenverse;

  return hashPick(`${opts.title}:${opts.summary || ""}`);
}
