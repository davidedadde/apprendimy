import { YoutubeTranscript } from "youtube-transcript";
import type { TranscriptCue } from "@/lib/types";

export function extractYoutubeId(input: string): string | null {
  try {
    if (/^[a-zA-Z0-9_-]{11}$/.test(input)) return input;
    const url = new URL(input);
    if (url.hostname.includes("youtu.be")) {
      return url.pathname.slice(1).slice(0, 11) || null;
    }
    const v = url.searchParams.get("v");
    if (v) return v;
    const parts = url.pathname.split("/");
    const embedIdx = parts.indexOf("embed");
    if (embedIdx >= 0 && parts[embedIdx + 1]) return parts[embedIdx + 1];
  } catch {
    return null;
  }
  return null;
}

export async function fetchYoutubeTranscript(
  youtubeId: string
): Promise<TranscriptCue[]> {
  const rows = await YoutubeTranscript.fetchTranscript(youtubeId, {
    lang: "it",
  }).catch(async () =>
    YoutubeTranscript.fetchTranscript(youtubeId).catch(() => [])
  );

  return (rows || []).map((r) => ({
    start: r.offset / 1000,
    duration: r.duration / 1000,
    text: r.text,
  }));
}

export function transcriptToPlain(cues: TranscriptCue[]): string {
  return cues.map((c) => c.text).join(" ").replace(/\s+/g, " ").trim();
}
