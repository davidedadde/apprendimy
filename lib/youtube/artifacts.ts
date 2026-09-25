import { eq } from "drizzle-orm";
import { generateWithFallback } from "@/lib/ai/prompts";
import { canAccessLesson } from "@/lib/course-access";
import { db } from "@/lib/db";
import { lessonArtifacts, lessons } from "@/lib/db/schema";
import {
  estimateEta,
  percentAtStageStart,
  stagePercent,
  type ArtifactProgress,
  type ArtifactStage,
} from "@/lib/media/artifact-progress";
import { transcribeMediaUrl } from "@/lib/media/transcribe";
import type { TranscriptCue } from "@/lib/types";
import {
  fetchYoutubeTranscript,
  transcriptToPlain,
} from "@/lib/youtube/transcript";

async function setProgress(
  lessonId: string,
  startedAt: string,
  stage: ArtifactStage,
  detail?: string | null,
  bytes?: number | null
) {
  const progress: ArtifactProgress = {
    stage,
    label:
      stage === "fetch"
        ? "Scarico il media"
        : stage === "captions"
          ? "Cerco le caption"
          : stage === "transcribe"
            ? "Trascrivo l'audio"
            : stage === "align"
              ? "Allineo i tempi"
              : stage === "summarize"
                ? "Scrivo il riassunto"
                : stage === "done"
                  ? "Pronto"
                  : stage === "failed"
                    ? "Errore"
                    : "In coda",
    percent:
      stage === "done"
        ? 100
        : Math.max(stagePercent(stage), percentAtStageStart(stage) + 2),
    etaSeconds: estimateEta(stage, startedAt, bytes),
    detail: detail || null,
    startedAt,
  };

  await db
    .update(lessonArtifacts)
    .set({
      status:
        stage === "failed"
          ? "failed"
          : stage === "done"
            ? "ready"
            : "processing",
      progress,
      error: stage === "failed" ? detail || "Generazione fallita" : null,
      updatedAt: new Date(),
    })
    .where(eq(lessonArtifacts.lessonId, lessonId));

  return progress;
}

export async function generateLessonArtifacts(
  lessonId: string,
  userId: string
) {
  const startedAt = new Date().toISOString();

  const allowed = await canAccessLesson(userId, lessonId);
  if (!allowed) {
    throw new Error("Lezione non trovata");
  }

  const [lesson] = await db
    .select()
    .from(lessons)
    .where(eq(lessons.id, lessonId))
    .limit(1);

  if (!lesson) {
    throw new Error("Lezione non trovata");
  }

  const existing = await db
    .select()
    .from(lessonArtifacts)
    .where(eq(lessonArtifacts.lessonId, lessonId))
    .limit(1);

  // If another run is fresh, don't start a duplicate (client keeps polling).
  const STALE_MS = 90_000;
  if (existing[0]?.status === "processing" && existing[0].updatedAt) {
    const age = Date.now() - new Date(existing[0].updatedAt).getTime();
    const stage = (existing[0].progress as ArtifactProgress | null)?.stage;
    const stuckAtStart = (!stage || stage === "queued") && age > 20_000;
    if (age < STALE_MS && !stuckAtStart) {
      return {
        transcript: existing[0].transcript,
        summary_md: existing[0].summaryMd,
        progress: existing[0].progress,
        status: "processing" as const,
      };
    }
  }

  const seed: ArtifactProgress = {
    stage: "queued",
    label: "In coda",
    percent: 2,
    etaSeconds: lesson.youtubeId ? 25 : 55,
    detail: lesson.youtubeId
      ? "Avvio caption YouTube…"
      : "Avvio download e trascrizione…",
    startedAt,
  };

  if (existing[0]) {
    await db
      .update(lessonArtifacts)
      .set({
        status: "processing",
        error: null,
        progress: seed,
        updatedAt: new Date(),
      })
      .where(eq(lessonArtifacts.lessonId, lessonId));
  } else {
    await db.insert(lessonArtifacts).values({
      lessonId,
      userId: lesson.userId,
      status: "processing",
      progress: seed,
    });
  }

  try {
    let transcript: TranscriptCue[] | null = null;
    let plain = "";
    let bytes: number | null = null;

    if (lesson.youtubeId) {
      await setProgress(lessonId, startedAt, "captions", "Caption YouTube…");
      transcript = await fetchYoutubeTranscript(lesson.youtubeId);
      plain = transcriptToPlain(transcript);
      if (!transcript.length) {
        await setProgress(
          lessonId,
          startedAt,
          "captions",
          "Nessuna caption pubblica — uso titolo e descrizione"
        );
      }
    } else if (lesson.sourceUrl) {
      await setProgress(lessonId, startedAt, "fetch", "Download del file…");

      const result = await transcribeMediaUrl(userId, lesson.sourceUrl, {
        title: lesson.title,
        onFetched: (n) => {
          bytes = n;
          void setProgress(
            lessonId,
            startedAt,
            "fetch",
            `Download ${(n / (1024 * 1024)).toFixed(1)} MB…`,
            n
          );
        },
        onExtracted: (n) => {
          bytes = n;
          void setProgress(
            lessonId,
            startedAt,
            "transcribe",
            `Audio ${(n / (1024 * 1024)).toFixed(1)} MB — trascrizione…`,
            n
          );
        },
      });
      transcript = result.cues;
      bytes = result.bytes;
      plain = transcriptToPlain(transcript);

      if (!transcript.length) {
        throw new Error(
          "Trascrizione vuota: il file non sembra contenere parlato riconoscibile."
        );
      }

      await setProgress(
        lessonId,
        startedAt,
        "align",
        `${transcript.length} segmenti · motore ${result.engine}`,
        bytes
      );
    } else {
      throw new Error(
        "Questa lezione non ha un URL media da trascrivere."
      );
    }

    if (!plain) {
      plain = `${lesson.title}. ${lesson.description || ""}`.trim();
    }

    if (transcript?.length) {
      await db
        .update(lessonArtifacts)
        .set({
          transcript,
          updatedAt: new Date(),
        })
        .where(eq(lessonArtifacts.lessonId, lessonId));
    }

    await setProgress(
      lessonId,
      startedAt,
      "summarize",
      "Riassunto didattico…",
      bytes
    );

    const { text } = await generateWithFallback(userId, {
      system: `Sei un editor didattico di Apprendimy. Scrivi riassunti di lezioni in italiano,
Markdown curato: ## sezioni, ### sottosezioni, bullet, e una sezione finale "## Da ricordare".
Niente fluff. Solo contenuto utile allo studio.`,
      prompt: `Riassumi questa lezione per lo studio.\n\nTitolo: ${lesson.title}\n\nContenuto/trascrizione:\n${plain.slice(0, 14000)}`,
    });

    const doneProgress: ArtifactProgress = {
      stage: "done",
      label: "Pronto",
      percent: 100,
      etaSeconds: 0,
      detail: transcript?.length
        ? `${transcript.length} battute trascritte`
        : "Riassunto pronto",
      startedAt,
    };

    await db
      .update(lessonArtifacts)
      .set({
        transcript,
        summaryMd: text,
        status: "ready",
        error: null,
        progress: doneProgress,
        updatedAt: new Date(),
      })
      .where(eq(lessonArtifacts.lessonId, lessonId));

    return { transcript, summary_md: text, progress: doneProgress };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Generazione fallita";
    await setProgress(lessonId, startedAt, "failed", message);
    throw error;
  }
}
