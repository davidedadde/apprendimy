import type { TranscriptCue } from "@/lib/types";

/**
 * YouTube caption discovery + fetch with optional auto-translation.
 * Uses the InnerTube player endpoint (same approach as youtube-transcript),
 * but exposes the full track list and translation languages so the UI can
 * offer language / translate controls like YouTube does.
 */

const INNERTUBE_URL =
  "https://www.youtube.com/youtubei/v1/player?key=AIzaSyA8eiZmM1FaDVjRy-df2KTyQ_vz_yYM39w";
const INNERTUBE_UA =
  "com.google.android.youtube/20.10.38 (Linux; U; Android 14) gzip";
const WEB_UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";

export type CaptionTrack = {
  languageCode: string;
  name: string;
  /** "asr" = auto-generated */
  kind: "asr" | "manual";
  baseUrl: string;
  isTranslatable: boolean;
};

export type TranslationLanguage = { languageCode: string; name: string };

export type CaptionCatalog = {
  tracks: CaptionTrack[];
  translationLanguages: TranslationLanguage[];
};

type RawTrack = {
  baseUrl?: string;
  languageCode?: string;
  kind?: string;
  isTranslatable?: boolean;
  name?: { simpleText?: string; runs?: { text: string }[] };
};

type RawTranslation = {
  languageCode?: string;
  languageName?: { simpleText?: string; runs?: { text: string }[] };
};

function label(n?: { simpleText?: string; runs?: { text: string }[] }) {
  if (!n) return "";
  if (n.simpleText) return n.simpleText;
  if (n.runs?.length) return n.runs.map((r) => r.text).join("");
  return "";
}

const catalogCache = new Map<
  string,
  { at: number; value: CaptionCatalog }
>();
const CATALOG_TTL = 1000 * 60 * 30;

async function fetchPlayerResponse(videoId: string): Promise<unknown | null> {
  try {
    const res = await fetch(INNERTUBE_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "User-Agent": INNERTUBE_UA,
      },
      body: JSON.stringify({
        context: {
          client: {
            clientName: "ANDROID",
            clientVersion: "20.10.38",
            androidSdkVersion: 34,
            hl: "it",
          },
        },
        videoId,
      }),
      cache: "no-store",
    });
    if (res.ok) {
      const data = await res.json();
      if (data?.captions) return data;
    }
  } catch {
    /* fall through */
  }

  // Web page fallback
  try {
    const res = await fetch(`https://www.youtube.com/watch?v=${videoId}`, {
      headers: { "User-Agent": WEB_UA, "Accept-Language": "it" },
      cache: "no-store",
    });
    const html = await res.text();
    const token = "var ytInitialPlayerResponse = ";
    const start = html.indexOf(token);
    if (start === -1) return null;
    let depth = 0;
    const jsonStart = start + token.length;
    for (let i = jsonStart; i < html.length; i++) {
      if (html[i] === "{") depth++;
      else if (html[i] === "}") {
        depth--;
        if (depth === 0) {
          return JSON.parse(html.slice(jsonStart, i + 1));
        }
      }
    }
  } catch {
    /* ignore */
  }
  return null;
}

export async function getCaptionCatalog(
  videoId: string
): Promise<CaptionCatalog> {
  const cached = catalogCache.get(videoId);
  if (cached && Date.now() - cached.at < CATALOG_TTL) return cached.value;

  const data = (await fetchPlayerResponse(videoId)) as {
    captions?: {
      playerCaptionsTracklistRenderer?: {
        captionTracks?: RawTrack[];
        translationLanguages?: RawTranslation[];
      };
    };
  } | null;

  const renderer = data?.captions?.playerCaptionsTracklistRenderer;
  const tracks: CaptionTrack[] = (renderer?.captionTracks || [])
    .filter((t) => t.baseUrl && t.languageCode)
    .map((t) => ({
      languageCode: t.languageCode!,
      name: label(t.name) || t.languageCode!,
      kind: t.kind === "asr" ? "asr" : "manual",
      baseUrl: t.baseUrl!,
      isTranslatable: Boolean(t.isTranslatable),
    }));

  const translationLanguages: TranslationLanguage[] = (
    renderer?.translationLanguages || []
  )
    .filter((t) => t.languageCode)
    .map((t) => ({
      languageCode: t.languageCode!,
      name: label(t.languageName) || t.languageCode!,
    }));

  const value = { tracks, translationLanguages };
  catalogCache.set(videoId, { at: Date.now(), value });
  return value;
}

function decodeEntities(s: string) {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/\s+/g, " ")
    .trim();
}

function parseTimedText(xml: string): TranscriptCue[] {
  const out: TranscriptCue[] = [];

  // srv3: <p t="ms" d="ms">…<s>word</s>…</p>
  const pRe = /<p\s+t="(\d+)"(?:\s+d="(\d+)")?[^>]*>([\s\S]*?)<\/p>/g;
  let m: RegExpExecArray | null;
  while ((m = pRe.exec(xml))) {
    const start = Number(m[1]) / 1000;
    const dur = Number(m[2] || 0) / 1000;
    const inner = m[3];
    let text = "";
    const sRe = /<s[^>]*>([^<]*)<\/s>/g;
    let sm: RegExpExecArray | null;
    let any = false;
    while ((sm = sRe.exec(inner))) {
      any = true;
      text += sm[1];
    }
    if (!any) text = inner.replace(/<[^>]+>/g, "");
    text = decodeEntities(text);
    if (text) out.push({ start, duration: dur, text });
  }
  if (out.length) return out;

  // classic: <text start="s" dur="s">…</text>
  const tRe = /<text\s+start="([\d.]+)"(?:\s+dur="([\d.]+)")?[^>]*>([\s\S]*?)<\/text>/g;
  while ((m = tRe.exec(xml))) {
    const text = decodeEntities(m[3].replace(/<[^>]+>/g, ""));
    if (text) {
      out.push({
        start: Number(m[1]),
        duration: Number(m[2] || 0),
        text,
      });
    }
  }
  return out;
}

/**
 * Fetch cues for a track. `tlang` asks YouTube to auto-translate.
 */
export async function fetchCaptionCues(
  videoId: string,
  opts: { lang?: string | null; tlang?: string | null }
): Promise<{ cues: TranscriptCue[]; track: CaptionTrack | null }> {
  const catalog = await getCaptionCatalog(videoId);
  if (!catalog.tracks.length) return { cues: [], track: null };

  const preferred =
    (opts.lang && catalog.tracks.find((t) => t.languageCode === opts.lang)) ||
    catalog.tracks.find((t) => t.kind === "manual") ||
    catalog.tracks[0];

  const url = new URL(preferred.baseUrl);
  if (!url.hostname.endsWith(".youtube.com")) {
    return { cues: [], track: preferred };
  }
  if (opts.tlang && opts.tlang !== preferred.languageCode) {
    url.searchParams.set("tlang", opts.tlang);
  }

  const res = await fetch(url.toString(), {
    headers: { "User-Agent": WEB_UA },
    cache: "no-store",
  });
  if (!res.ok) return { cues: [], track: preferred };
  const xml = await res.text();
  return { cues: parseTimedText(xml), track: preferred };
}
