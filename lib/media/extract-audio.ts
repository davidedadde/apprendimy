import { spawn } from "child_process";
import { mkdir, readFile, rm, stat, writeFile } from "fs/promises";
import { tmpdir } from "os";
import { join } from "path";

/** Whisper soft limit after audio extract. */
export const MAX_TRANSCRIBE_BYTES = 24 * 1024 * 1024;

function resolveFfmpegPath(): string {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const ffmpegStatic = require("ffmpeg-static") as string | null;
  if (!ffmpegStatic) {
    throw new Error(
      "ffmpeg non disponibile: impossibile estrarre l'audio da video grandi."
    );
  }
  return ffmpegStatic;
}

function runFfmpeg(args: string[], timeoutMs = 120_000): Promise<void> {
  const bin = resolveFfmpegPath();
  return new Promise((resolve, reject) => {
    const child = spawn(bin, args, { stdio: ["ignore", "ignore", "pipe"] });
    let stderr = "";
    const timer = setTimeout(() => {
      child.kill("SIGKILL");
      reject(new Error("ffmpeg timeout: estrazione audio troppo lenta"));
    }, timeoutMs);
    child.stderr?.on("data", (chunk: Buffer) => {
      stderr += chunk.toString("utf8");
      if (stderr.length > 8000) stderr = stderr.slice(-4000);
    });
    child.on("error", (e) => {
      clearTimeout(timer);
      reject(e);
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      if (code === 0) resolve();
      else {
        reject(
          new Error(
            `ffmpeg exit ${code}: ${stderr.split("\n").slice(-6).join(" ").slice(0, 400)}`
          )
        );
      }
    });
  });
}

export type ExtractedAudio = {
  path: string;
  bytes: Uint8Array;
  mimeType: "audio/mpeg";
  fileName: string;
  byteLength: number;
  /** Temp dir to delete when done (includes the audio file). */
  cleanupDir: string;
};

/**
 * Demux/compress source media to mono 16kHz MP3 under Whisper's ~25MB limit.
 */
export async function extractAudioTrack(
  sourcePath: string,
  opts?: { bitrateKbps?: number }
): Promise<ExtractedAudio> {
  const dir = join(
    tmpdir(),
    `apprendimy-audio-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  );
  await mkdir(dir, { recursive: true });
  const outPath = join(dir, "audio.mp3");

  const bitrates = [
    opts?.bitrateKbps,
    48,
    32,
    24,
  ].filter((n): n is number => typeof n === "number" && n > 0);

  let lastError: unknown;
  for (const kbps of bitrates) {
    try {
      await runFfmpeg([
        "-y",
        "-i",
        sourcePath,
        "-vn",
        "-ac",
        "1",
        "-ar",
        "16000",
        "-b:a",
        `${kbps}k`,
        "-f",
        "mp3",
        outPath,
      ]);
      const st = await stat(outPath);
      if (st.size === 0) {
        throw new Error("Audio estratto vuoto");
      }
      if (st.size > MAX_TRANSCRIBE_BYTES) {
        lastError = new Error(
          `Audio ancora troppo grande (${Math.round(st.size / (1024 * 1024))}MB) a ${kbps}kbps`
        );
        continue;
      }
      const buf = await readFile(outPath);
      return {
        path: outPath,
        bytes: new Uint8Array(buf),
        mimeType: "audio/mpeg",
        fileName: "lesson-audio.mp3",
        byteLength: buf.byteLength,
        cleanupDir: dir,
      };
    } catch (e) {
      lastError = e;
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error("Estrazione audio fallita");
}

/** Write bytes to a temp file for transcription helpers. */
export async function writeTempMedia(
  bytes: Uint8Array,
  fileName: string
): Promise<{ path: string; cleanupDir: string }> {
  const dir = join(
    tmpdir(),
    `apprendimy-up-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  );
  await mkdir(dir, { recursive: true });
  const path = join(dir, fileName.replace(/[^\w.-]+/g, "_").slice(0, 80) || "media.bin");
  await writeFile(path, bytes);
  return { path, cleanupDir: dir };
}

export async function cleanupTempDir(dir: string | null | undefined) {
  if (!dir) return;
  await rm(dir, { recursive: true, force: true }).catch(() => undefined);
}
