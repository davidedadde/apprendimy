import { generateWithFallback } from "@/lib/ai/prompts";
import type { TranscriptCue } from "@/lib/types";

const cache = new Map<string, { at: number; cues: TranscriptCue[] }>();
const TTL = 1000 * 60 * 60 * 6;
const CHUNK_CHARS = 5500;
const PARALLEL = 3;

export const TRANSLATE_TARGETS: { languageCode: string; name: string }[] = [
  { languageCode: "it", name: "Italiano" },
  { languageCode: "en", name: "English" },
  { languageCode: "es", name: "Español" },
  { languageCode: "fr", name: "Français" },
  { languageCode: "de", name: "Deutsch" },
  { languageCode: "pt", name: "Português" },
  { languageCode: "nl", name: "Nederlands" },
  { languageCode: "pl", name: "Polski" },
  { languageCode: "ro", name: "Română" },
  { languageCode: "tr", name: "Türkçe" },
  { languageCode: "ru", name: "Русский" },
  { languageCode: "ar", name: "العربية" },
  { languageCode: "hi", name: "हिन्दी" },
  { languageCode: "zh", name: "中文" },
  { languageCode: "ja", name: "日本語" },
  { languageCode: "ko", name: "한국어" },
];

function langName(code: string) {
  try {
    return (
      new Intl.DisplayNames(["en"], { type: "language" }).of(code) || code
    );
  } catch {
    return code;
  }
}

function chunk(cues: TranscriptCue[]) {
  const out: TranscriptCue[][] = [];
  let cur: TranscriptCue[] = [];
  let len = 0;
  for (const c of cues) {
    if (len + c.text.length > CHUNK_CHARS && cur.length) {
      out.push(cur);
      cur = [];
      len = 0;
    }
    cur.push(c);
    len += c.text.length;
  }
  if (cur.length) out.push(cur);
  return out;
}

function parseArray(text: string): string[] | null {
  const cleaned = text
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "");
  try {
    const v = JSON.parse(cleaned);
    if (Array.isArray(v) && v.every((x) => typeof x === "string")) return v;
  } catch {
    // try to locate the first [...] block
    const m = cleaned.match(/\[[\s\S]*\]/);
    if (m) {
      try {
        const v = JSON.parse(m[0]);
        if (Array.isArray(v) && v.every((x) => typeof x === "string")) return v;
      } catch {
        /* ignore */
      }
    }
  }
  return null;
}

async function translateChunk(
  userId: string,
  part: TranscriptCue[],
  target: string
): Promise<TranscriptCue[]> {
  const lines = part.map((c) => c.text);
  const { text } = await generateWithFallback(userId, {
    system: `You translate subtitle lines. Output ONLY a JSON array of strings with exactly ${lines.length} items, same order, one translation per input line. Keep it natural and concise like real subtitles. Preserve numbers, names, and bracketed sound tags like [music]. No commentary, no markdown.`,
    prompt: `Target language: ${langName(target)} (${target}).\n\nInput lines (JSON):\n${JSON.stringify(lines)}`,
  });
  const arr = parseArray(text);
  if (!arr || arr.length !== lines.length) {
    // Fall back to original text for this chunk rather than misaligning
    return part;
  }
  return part.map((c, i) => ({ ...c, text: arr[i].trim() || c.text }));
}

export async function translateCues(
  userId: string,
  cues: TranscriptCue[],
  target: string,
  cacheKey: string
): Promise<TranscriptCue[]> {
  if (!cues.length) return cues;
  const key = `${cacheKey}:${target}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL) return hit.cues;

  const parts = chunk(cues);
  const results: TranscriptCue[][] = new Array(parts.length);
  let cursor = 0;
  async function worker() {
    while (cursor < parts.length) {
      const i = cursor++;
      results[i] = await translateChunk(userId, parts[i], target);
    }
  }
  await Promise.all(
    Array.from({ length: Math.min(PARALLEL, parts.length) }, worker)
  );

  const out = results.flat();
  cache.set(key, { at: Date.now(), cues: out });
  return out;
}
