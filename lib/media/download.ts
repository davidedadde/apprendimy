import { createWriteStream } from "fs";
import { mkdir, readFile, stat } from "fs/promises";
import { tmpdir } from "os";
import { join } from "path";
import { Readable } from "stream";
import { pipeline } from "stream/promises";
import {
  isLikelyDirectMediaUrl,
  resolveMediaDownloadUrl,
} from "@/lib/media/resolve-url";
import { safeFetch } from "@/lib/net/safe-fetch";

/** Absolute cap on downloaded source media (before audio extract). */
export const MAX_DOWNLOAD_BYTES = 500 * 1024 * 1024;
/** Don't hang forever on slow / blocked hosts. */
export const DOWNLOAD_TIMEOUT_MS = 120_000;

const MIME_BY_EXT: Record<string, string> = {
  mp4: "video/mp4",
  webm: "video/webm",
  ogg: "audio/ogg",
  mp3: "audio/mpeg",
  m4a: "audio/mp4",
  wav: "audio/wav",
  aac: "audio/aac",
  mov: "video/quicktime",
  flac: "audio/flac",
};

export type DownloadedMedia = {
  path: string;
  mimeType: string;
  fileName: string;
  byteLength: number;
  finalUrl: string;
};

export function browserHeaders(sourceUrl: string): Record<string, string> {
  let referer: string | undefined;
  try {
    const u = new URL(sourceUrl);
    referer = `${u.protocol}//${u.host}/`;
  } catch {
    /* ignore */
  }
  return {
    "User-Agent":
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
    Accept: "audio/*,video/*,application/octet-stream,*/*;q=0.8",
    "Accept-Language": "it-IT,it;q=0.9,en-US;q=0.8,en;q=0.7",
    ...(referer ? { Referer: referer } : {}),
  };
}

export function guessMime(url: string, header?: string | null): string {
  if (header) {
    const raw = header.split(";")[0].trim().toLowerCase();
    if (/^audio\/|^video\//i.test(raw)) return raw;
  }
  try {
    const path = new URL(url).pathname.toLowerCase();
    const ext = path.split(".").pop() || "";
    if (MIME_BY_EXT[ext]) return MIME_BY_EXT[ext];
  } catch {
    /* ignore */
  }
  return "video/mp4";
}

export function guessFileName(url: string, mimeType: string): string {
  let fileName = "lesson-media";
  try {
    const last = new URL(url).pathname.split("/").filter(Boolean).pop();
    if (last) fileName = decodeURIComponent(last).slice(0, 80);
  } catch {
    /* ignore */
  }
  if (!/\.[a-z0-9]+$/i.test(fileName)) {
    const ext =
      Object.entries(MIME_BY_EXT).find(([, m]) => m === mimeType)?.[0] || "mp4";
    fileName = `${fileName}.${ext}`;
  }
  return fileName;
}

function extForMime(mimeType: string, fallbackUrl: string): string {
  const fromMime =
    Object.entries(MIME_BY_EXT).find(([, m]) => m === mimeType)?.[0] || null;
  if (fromMime) return fromMime;
  try {
    const ext = new URL(fallbackUrl).pathname.split(".").pop();
    if (ext && /^[a-z0-9]{2,5}$/i.test(ext)) return ext.toLowerCase();
  } catch {
    /* ignore */
  }
  return "bin";
}

function looksLikeHtml(buf: Buffer): boolean {
  const head = buf.subarray(0, Math.min(buf.length, 512)).toString("utf8").trim();
  return (
    /^<!DOCTYPE\s+html/i.test(head) ||
    /^<html[\s>]/i.test(head) ||
    /<head[\s>]/i.test(head)
  );
}

async function handleGoogleDriveConfirm(
  html: string,
  fileIdHint: string | null
): Promise<string | null> {
  // Large Drive files return an interstitial with confirm= token
  const confirm =
    html.match(/confirm=([0-9A-Za-z_-]+)/)?.[1] ||
    html.match(/name="confirm"\s+value="([^"]+)"/)?.[1];
  const id =
    fileIdHint ||
    html.match(/[?&]id=([0-9A-Za-z_-]+)/)?.[1] ||
    html.match(/\/file\/d\/([^/]+)/)?.[1];
  if (!confirm || !id) return null;
  return `https://drive.google.com/uc?export=download&confirm=${encodeURIComponent(confirm)}&id=${encodeURIComponent(id)}`;
}

/**
 * Stream a remote media URL to a temp file with browser-like headers.
 * Resolves Drive/Dropbox share links and rejects HTML error pages.
 */
export async function downloadMediaToTemp(
  sourceUrl: string,
  opts?: { onProgress?: (bytes: number) => void }
): Promise<DownloadedMedia> {
  const dir = join(
    tmpdir(),
    `apprendimy-dl-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  );
  await mkdir(dir, { recursive: true });

  let url = resolveMediaDownloadUrl(sourceUrl);
  let driveId: string | null = null;
  try {
    driveId = new URL(url).searchParams.get("id");
  } catch {
    /* ignore */
  }

  for (let attempt = 0; attempt < 2; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), DOWNLOAD_TIMEOUT_MS);

    let res: Response;
    try {
      res = await safeFetch(url, {
        headers: browserHeaders(url),
        signal: controller.signal,
      });
    } catch (e) {
      clearTimeout(timer);
      if (e instanceof Error && e.name === "AbortError") {
        throw new Error(
          `Download troppo lento (oltre ${Math.round(DOWNLOAD_TIMEOUT_MS / 1000)}s). ` +
            `Usa un link diretto al file (.mp4 / .mp3) pubblico.`
        );
      }
      throw new Error(
        `Non riesco a raggiungere il media: ${e instanceof Error ? e.message : "errore di rete"}`
      );
    } finally {
      clearTimeout(timer);
    }

    if (!res.ok) {
      throw new Error(
        `Non riesco a scaricare il media (HTTP ${res.status}). ` +
          `Controlla che l'URL sia pubblico e raggiungibile senza login.`
      );
    }

    const finalUrl = res.url || url;
    const contentType = (res.headers.get("content-type") || "").toLowerCase();
    const declared = Number(res.headers.get("content-length") || 0);
    if (declared > MAX_DOWNLOAD_BYTES) {
      throw new Error(
        `File troppo grande (${Math.round(declared / (1024 * 1024))}MB). ` +
          `Limite download ${Math.round(MAX_DOWNLOAD_BYTES / (1024 * 1024))}MB.`
      );
    }

    if (!res.body) {
      throw new Error("Risposta media senza body.");
    }

    // Peek first chunk to detect HTML (Drive interstitial / login / 404 page)
    const reader = res.body.getReader();
    const first = await reader.read();
    const firstBuf = first.value ? Buffer.from(first.value) : Buffer.alloc(0);

    if (
      contentType.includes("text/html") ||
      contentType.includes("application/xhtml") ||
      looksLikeHtml(firstBuf)
    ) {
      const html = Buffer.concat([
        firstBuf,
        // drain a bit more for confirm token
        ...(await (async () => {
          const parts: Buffer[] = [];
          let total = firstBuf.length;
          while (total < 64_000) {
            const { done, value } = await reader.read();
            if (done) break;
            parts.push(Buffer.from(value));
            total += value.byteLength;
          }
          try {
            await reader.cancel();
          } catch {
            /* ignore */
          }
          return parts;
        })()),
      ]).toString("utf8");

      if (attempt === 0) {
        const next = await handleGoogleDriveConfirm(html, driveId);
        if (next) {
          url = next;
          continue;
        }
      }

      throw new Error(
        "L'URL non punta a un file audio/video scaricabile (ho ricevuto una pagina web). " +
          "Incolla un link diretto .mp4/.mp3, oppure un link Drive/Dropbox pubblico di condivisione."
      );
    }

    const mimeType = guessMime(finalUrl, contentType);
    const fileName = guessFileName(finalUrl, mimeType);
    const dest = join(dir, `source.${extForMime(mimeType, finalUrl)}`);

    // Rebuild a stream: first chunk + remainder
    async function* replay() {
      if (firstBuf.length) yield firstBuf;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        yield Buffer.from(value);
      }
    }

    const nodeStream = Readable.from(replay());
    let written = 0;
    nodeStream.on("data", (chunk: Buffer | string) => {
      written +=
        typeof chunk === "string" ? Buffer.byteLength(chunk) : chunk.length;
      if (written > MAX_DOWNLOAD_BYTES) {
        nodeStream.destroy(
          new Error(
            `File troppo grande (>${Math.round(MAX_DOWNLOAD_BYTES / (1024 * 1024))}MB).`
          )
        );
        return;
      }
      opts?.onProgress?.(written);
    });

    try {
      await pipeline(nodeStream, createWriteStream(dest));
    } catch (e) {
      throw e instanceof Error ? e : new Error("Download media interrotto");
    }

    const st = await stat(dest);
    if (st.size === 0) {
      throw new Error("Il file media è vuoto.");
    }

    // Final HTML safety check (small responses)
    if (st.size < 64_000) {
      const probe = await readFile(dest);
      if (looksLikeHtml(probe)) {
        throw new Error(
          "Il download ha restituito HTML invece del media. " +
            "Serve un URL diretto al file, non una pagina di anteprima."
        );
      }
    }

    if (
      !isLikelyDirectMediaUrl(finalUrl) &&
      !/^audio\/|^video\//i.test(mimeType) &&
      !contentType.includes("octet-stream")
    ) {
      // Soft warning path — still try ffmpeg; often CDNs omit type
    }

    return {
      path: dest,
      mimeType,
      fileName,
      byteLength: st.size,
      finalUrl,
    };
  }

  throw new Error("Download media non riuscito dopo i tentativi.");
}
