import { eq } from "drizzle-orm";
import { readFile, rm } from "fs/promises";
import { dirname } from "path";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { decryptSecret } from "@/lib/crypto";
import { downloadMediaToTemp } from "@/lib/media/download";
import {
  cleanupTempDir,
  extractAudioTrack,
  MAX_TRANSCRIBE_BYTES,
} from "@/lib/media/extract-audio";
import type { TranscriptCue } from "@/lib/types";

export type MediaBlob = {
  bytes: Uint8Array;
  mimeType: string;
  fileName: string;
  byteLength: number;
};

async function resolveOpenAiKey(userId: string): Promise<string | null> {
  const [profile] = await db
    .select({ encryptedApiKeys: users.encryptedApiKeys })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  const encrypted = profile?.encryptedApiKeys || {};
  if (encrypted.openai) {
    try {
      return decryptSecret(encrypted.openai);
    } catch {
      /* fall through */
    }
  }
  return process.env.OPENAI_API_KEY || null;
}

function resolveGroqKey(): string {
  return process.env.GROQ_API_KEY || "";
}

function isAudioMime(mime: string) {
  return /^audio\//i.test(mime);
}

function needsAudioExtract(mime: string, byteLength: number) {
  if (byteLength > MAX_TRANSCRIBE_BYTES) return true;
  if (/^video\//i.test(mime)) return true;
  return false;
}

type WhisperEndpoint = {
  url: string;
  apiKey: string;
  model: string;
  label: "groq" | "openai";
};

/** OpenAI-compatible Whisper (Groq free tier or OpenAI). */
async function transcribeWithWhisper(
  endpoint: WhisperEndpoint,
  media: MediaBlob
): Promise<TranscriptCue[]> {
  const form = new FormData();
  const copy = new Uint8Array(media.bytes);
  form.append(
    "file",
    new File([copy], media.fileName, { type: media.mimeType })
  );
  form.append("model", endpoint.model);
  form.append("response_format", "verbose_json");
  form.append("timestamp_granularities[]", "segment");
  form.append("language", "it");

  const res = await fetch(endpoint.url, {
    method: "POST",
    headers: { Authorization: `Bearer ${endpoint.apiKey}` },
    body: form,
  });
  const data = (await res.json()) as {
    error?: { message?: string };
    segments?: { start: number; end: number; text: string }[];
    text?: string;
  };
  if (!res.ok) {
    throw new Error(
      data.error?.message ||
        `${endpoint.label} whisper HTTP ${res.status}`
    );
  }

  if (data.segments?.length) {
    return data.segments
      .map((s) => ({
        start: s.start,
        duration: Math.max(0.4, s.end - s.start),
        text: s.text.trim(),
      }))
      .filter((c) => c.text);
  }

  if (data.text?.trim()) {
    const words = data.text.trim().split(/\s+/);
    const cues: TranscriptCue[] = [];
    const chunk = 18;
    for (let i = 0; i < words.length; i += chunk) {
      const slice = words.slice(i, i + chunk).join(" ");
      cues.push({ start: (i / chunk) * 8, duration: 8, text: slice });
    }
    return cues;
  }

  return [];
}

/**
 * Prepare a transcribable blob: download remote media, extract compressed
 * audio when the source is video or over the inline size limit.
 */
export async function prepareTranscribeMedia(
  sourceUrl: string,
  opts?: {
    onFetched?: (bytes: number) => void;
    onExtracted?: (bytes: number) => void;
  }
): Promise<{
  media: MediaBlob;
  /** Optional path to extracted audio / source file */
  sourcePath: string | null;
  sourceMime: string | null;
  cleanupDirs: string[];
}> {
  let lastReported = 0;
  const downloaded = await downloadMediaToTemp(sourceUrl, {
    onProgress: (n) => {
      if (n - lastReported >= 2 * 1024 * 1024) {
        lastReported = n;
        opts?.onFetched?.(n);
      }
    },
  });
  opts?.onFetched?.(downloaded.byteLength);

  const cleanupDirs = [dirname(downloaded.path)];
  let media: MediaBlob;
  let sourcePath: string | null = downloaded.path;
  let sourceMime: string | null = downloaded.mimeType;

  if (needsAudioExtract(downloaded.mimeType, downloaded.byteLength)) {
    try {
      const audio = await extractAudioTrack(downloaded.path);
      cleanupDirs.push(audio.cleanupDir);
      opts?.onExtracted?.(audio.byteLength);
      media = {
        bytes: audio.bytes,
        mimeType: audio.mimeType,
        fileName: audio.fileName,
        byteLength: audio.byteLength,
      };
      sourcePath = audio.path;
      sourceMime = audio.mimeType;
    } catch (e) {
      console.warn(
        "[transcribe] audio extract failed, will try full media / Files API:",
        e instanceof Error ? e.message : e
      );
      if (downloaded.byteLength <= MAX_TRANSCRIBE_BYTES) {
        const bytes = new Uint8Array(await readFile(downloaded.path));
        media = {
          bytes,
          mimeType: downloaded.mimeType,
          fileName: downloaded.fileName,
          byteLength: bytes.byteLength,
        };
      } else if (isAudioMime(downloaded.mimeType)) {
        // Too big even as audio — leave media empty sentinel; caller uses Files API
        media = {
          bytes: new Uint8Array(),
          mimeType: downloaded.mimeType,
          fileName: downloaded.fileName,
          byteLength: downloaded.byteLength,
        };
      } else {
        media = {
          bytes: new Uint8Array(),
          mimeType: downloaded.mimeType,
          fileName: downloaded.fileName,
          byteLength: downloaded.byteLength,
        };
      }
    }
  } else {
    const bytes = new Uint8Array(await readFile(downloaded.path));
    media = {
      bytes,
      mimeType: downloaded.mimeType,
      fileName: downloaded.fileName,
      byteLength: bytes.byteLength,
    };
    opts?.onExtracted?.(media.byteLength);
  }

  return { media, sourcePath, sourceMime, cleanupDirs };
}

/**
 * Transcribe a non-YouTube media URL into timed cues.
 * Uses Groq Whisper (platform free key), then optional OpenAI Whisper BYOK.
 */
export async function transcribeMediaUrl(
  userId: string,
  sourceUrl: string,
  opts?: {
    title?: string;
    onFetched?: (bytes: number) => void;
    onExtracted?: (bytes: number) => void;
  }
): Promise<{
  cues: TranscriptCue[];
  bytes: number;
  engine: "whisper";
}> {
  const prepared = await prepareTranscribeMedia(sourceUrl, {
    onFetched: opts?.onFetched,
    onExtracted: opts?.onExtracted,
  });

  try {
    const groqKey = resolveGroqKey();
    const openaiKey = await resolveOpenAiKey(userId);

    if (prepared.media.bytes.byteLength === 0 && !prepared.sourcePath) {
      throw new Error(
        "Non sono riuscito a preparare l'audio da questo URL. Usa un file .mp4/.mp3 diretto."
      );
    }

    const whisperTargets: WhisperEndpoint[] = [];
    if (groqKey) {
      whisperTargets.push({
        url: "https://api.groq.com/openai/v1/audio/transcriptions",
        apiKey: groqKey,
        model: process.env.GROQ_WHISPER_MODEL || "whisper-large-v3-turbo",
        label: "groq",
      });
    }
    if (openaiKey) {
      whisperTargets.push({
        url: "https://api.openai.com/v1/audio/transcriptions",
        apiKey: openaiKey,
        model: "whisper-1",
        label: "openai",
      });
    }

    if (!whisperTargets.length) {
      throw new Error(
        "Serve GROQ_API_KEY per trascrivere i video non-YouTube."
      );
    }

    if (prepared.media.bytes.byteLength > 0) {
      let lastError: unknown;
      for (const endpoint of whisperTargets) {
        try {
          const cues = await transcribeWithWhisper(endpoint, prepared.media);
          if (cues.length) {
            return {
              cues,
              bytes: prepared.media.byteLength,
              engine: "whisper",
            };
          }
        } catch (e) {
          lastError = e;
          console.warn(
            `[transcribe] ${endpoint.label} whisper failed:`,
            e instanceof Error ? e.message : e
          );
        }
      }
      throw lastError instanceof Error
        ? lastError
        : new Error("La trascrizione Whisper non è riuscita.");
    }

    throw new Error("Trascrizione non riuscita: audio non disponibile.");
  } finally {
    for (const dir of prepared.cleanupDirs) {
      await cleanupTempDir(dir);
    }
    if (prepared.sourcePath) {
      await rm(dirname(prepared.sourcePath), {
        recursive: true,
        force: true,
      }).catch(() => undefined);
    }
  }
}

/** @deprecated kept for callers that still import the old helper */
export async function fetchMediaBlob(sourceUrl: string): Promise<MediaBlob> {
  const prepared = await prepareTranscribeMedia(sourceUrl);
  try {
    if (prepared.media.bytes.byteLength === 0 && prepared.sourcePath) {
      const bytes = new Uint8Array(await readFile(prepared.sourcePath));
      return {
        bytes,
        mimeType: prepared.sourceMime || "application/octet-stream",
        fileName: prepared.media.fileName,
        byteLength: bytes.byteLength,
      };
    }
    return prepared.media;
  } finally {
    for (const dir of prepared.cleanupDirs) {
      await cleanupTempDir(dir);
    }
  }
}
