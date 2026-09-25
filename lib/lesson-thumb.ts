/** Deterministic pastel-dark palette from a string seed */
const PALETTES = [
  ["#1a1a1a", "#3d4a2e", "#c8f06a"],
  ["#121212", "#2a3340", "#8ec8ff"],
  ["#141414", "#3a2e2e", "#ffb4a2"],
  ["#101010", "#2e3a3a", "#7ee0c8"],
  ["#151515", "#3a2e3a", "#e0b0ff"],
  ["#111111", "#3a3828", "#f0d46a"],
  ["#131313", "#28323a", "#a2c4ff"],
  ["#121212", "#322828", "#ff8a8a"],
];

export function hashSeed(input: string): number {
  let h = 0;
  for (let i = 0; i < input.length; i++) h = (h * 31 + input.charCodeAt(i)) >>> 0;
  return h;
}

export function lessonPalette(title: string) {
  return PALETTES[hashSeed(title) % PALETTES.length];
}

export function lessonInitials(title: string) {
  const words = title
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!words.length) return "L";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}

export type FileKind =
  | "pdf"
  | "doc"
  | "sheet"
  | "slide"
  | "audio"
  | "image"
  | "archive"
  | "code"
  | "link"
  | "video"
  | "quiz"
  | "unknown";

export function detectFileKind(opts: {
  type?: string | null;
  sourceUrl?: string | null;
  youtubeId?: string | null;
}): FileKind {
  if (opts.type === "quiz") return "quiz";
  if (opts.youtubeId) return "video";

  const url = (opts.sourceUrl || "").toLowerCase();
  const path = url.split("?")[0];

  if (/\.(mp4|webm|mov|m3u8)$/i.test(path) || /youtube|youtu\.be|vimeo/.test(url))
    return "video";
  if (/\.(mp3|wav|m4a|ogg|aac)$/i.test(path)) return "audio";
  if (/\.(png|jpe?g|gif|webp|svg)$/i.test(path)) return "image";
  if (/\.pdf$/i.test(path)) return "pdf";
  if (/\.(docx?|rtf|txt|md)$/i.test(path)) return "doc";
  if (/\.(xlsx?|csv)$/i.test(path)) return "sheet";
  if (/\.(pptx?|key)$/i.test(path)) return "slide";
  if (/\.(zip|rar|7z|tar|gz)$/i.test(path)) return "archive";
  if (/\.(js|ts|tsx|py|java|go|rs|c|cpp|html|css|json)$/i.test(path))
    return "code";
  if (opts.type === "doc") return url ? "link" : "doc";
  if (opts.type === "video") return "video";
  return url ? "link" : "unknown";
}

export function fileExtLabel(kind: FileKind, sourceUrl?: string | null): string {
  if (kind === "quiz") return "QUIZ";
  if (kind === "video") return "VIDEO";
  if (kind === "link") return "LINK";
  if (kind === "unknown") return "FILE";
  const path = (sourceUrl || "").split("?")[0];
  const m = path.match(/\.([a-z0-9]+)$/i);
  if (m) return m[1].toUpperCase();
  return kind.toUpperCase();
}

export function youtubeThumb(youtubeId: string) {
  return `https://i.ytimg.com/vi/${youtubeId}/hqdefault.jpg`;
}
