import { extractYoutubeId } from "@/lib/youtube/transcript";
import { resolveMediaDownloadUrl } from "@/lib/media/resolve-url";

export type ParsedMedia = {
  kind: "youtube" | "media" | "link";
  youtubeId: string | null;
  sourceUrl: string;
  titleHint: string;
};

/** Parse YouTube or any direct/stream media URL the user pastes. */
export function parseMediaInput(raw: string): ParsedMedia | null {
  const input = raw.trim();
  if (!input) return null;

  const yt = extractYoutubeId(input);
  if (yt) {
    return {
      kind: "youtube",
      youtubeId: yt,
      sourceUrl: `https://www.youtube.com/watch?v=${yt}`,
      titleHint: "Video YouTube",
    };
  }

  try {
    const url = new URL(input);
    if (!/^https?:$/i.test(url.protocol)) return null;
    const resolved = resolveMediaDownloadUrl(url.toString());
    const resolvedUrl = new URL(resolved);
    const path = resolvedUrl.pathname.toLowerCase();
    const host = resolvedUrl.hostname.toLowerCase();
    const isMedia =
      /\.(mp4|webm|ogg|m3u8|mp3|m4a|wav|aac|mov|flac)(\?|$)/i.test(path) ||
      /vimeo\.com|drive\.google\.com|dropbox\.com|dropboxusercontent|cloudflarestream|mux\.com|bunnycdn|mediadelivery|onedrive\.live|sharepoint\.com/i.test(
        host
      );

    const titleHint =
      decodeURIComponent(path.split("/").filter(Boolean).pop() || "")
        .replace(/\.[a-z0-9]+$/i, "")
        .replace(/[-_]+/g, " ")
        .trim() || host.replace(/^www\./, "");

    return {
      kind: isMedia ? "media" : "link",
      youtubeId: null,
      sourceUrl: resolved,
      titleHint: titleHint.slice(0, 80) || "Lezione",
    };
  } catch {
    return null;
  }
}

export function makeShareSlug(title: string): string {
  const base = title
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 32);
  const rand = Math.random().toString(36).slice(2, 8);
  return `${base || "corso"}-${rand}`;
}

export function makeShareCode(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < 8; i++) {
    out += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return out;
}
