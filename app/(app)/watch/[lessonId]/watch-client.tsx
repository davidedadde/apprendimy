"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import ReactMarkdown from "react-markdown";
import { ChevronLeft, Layers, Sparkles } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { MediaPlayer } from "@/components/media-player";
import { OpenTutorButton } from "@/components/open-tutor-button";
import { TranscriptionTimeline } from "@/components/transcription-timeline";
import { SummaryExportBar } from "@/components/summary-export";
import { StudyProLayout } from "@/components/study-notes/notes-editor";
import { TranscriptPanel, VideoPlayer } from "@/components/video-player";
import type { ArtifactProgress } from "@/lib/media/artifact-progress";
import type { TranscriptCue } from "@/lib/types";
import { cn } from "@/lib/utils";

type LessonPayload = {
  owned?: boolean;
  lesson: {
    id: string;
    title: string;
    author: string | null;
    cover_url?: string | null;
    description: string | null;
    youtube_id: string | null;
    source_url: string | null;
    enrollment_id: string;
    course_kind?: string | null;
  };
  artifact: {
    transcript: TranscriptCue[] | null;
    has_transcript?: boolean;
    summary_md: string | null;
    status: string;
    error?: string | null;
    progress?: ArtifactProgress | null;
  } | null;
  progress?: {
    last_position_seconds: number;
    completed: boolean;
  } | null;
};

export type { LessonPayload };

export function WatchClient({
  lessonId,
  initialData = null,
}: {
  lessonId: string;
  initialData?: LessonPayload | null;
}) {
  const [data, setData] = useState<LessonPayload | null>(initialData);
  const [loadError, setLoadError] = useState<string | null>(
    initialData === null ? null : null
  );
  const postPending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [autoTried, setAutoTried] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);
  const [tab, setTab] = useState<"summary" | "transcript">("summary");
  const [seconds, setSeconds] = useState(0);
  const [proNotes, setProNotes] = useState(false);
  const lastSentAt = useRef(0);
  const transcriptLoaded = useRef(Boolean(initialData?.artifact?.transcript?.length));

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("notes") === "1" || params.get("notes") === "open") {
      setProNotes(true);
    }
  }, []);

  const load = useCallback(async () => {
    try {
      const r = await fetch(`/api/lessons/${lessonId}`);
      const json = await r.json();
      if (!r.ok || !json.lesson) throw new Error(json.error || "Non riesco a caricare questa lezione.");
      setData((prev) => ({
        ...json,
        artifact: json.artifact
          ? {
              ...json.artifact,
              // Keep an already-loaded transcript if the light payload omits it
              transcript:
                json.artifact.transcript ?? prev?.artifact?.transcript ?? null,
            }
          : null,
      }));
      setLoadError(null);
      return json as LessonPayload;
    } catch (e) {
      setLoadError(
        e instanceof Error ? e.message : "Controlla la connessione e riprova."
      );
      return null;
    }
  }, [lessonId]);

  useEffect(() => {
    if (initialData) return;
    void load();
  }, [initialData, load]);

  useEffect(() => {
    if (tab !== "transcript") return;
    if (transcriptLoaded.current) return;
    if (!data?.artifact?.has_transcript && !data?.artifact?.status) return;
    if (data.artifact?.transcript?.length) {
      transcriptLoaded.current = true;
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const r = await fetch(`/api/lessons/${lessonId}?include=transcript`);
        const json = await r.json();
        if (!r.ok || cancelled) return;
        transcriptLoaded.current = true;
        setData((d) =>
          d
            ? {
                ...d,
                artifact: d.artifact
                  ? {
                      ...d.artifact,
                      transcript: json.artifact?.transcript ?? null,
                      has_transcript: Boolean(
                        json.artifact?.has_transcript ??
                          json.artifact?.transcript?.length
                      ),
                    }
                  : null,
              }
            : d
        );
      } catch {
        /* ignore — UI shows empty transcript */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [tab, lessonId, data?.artifact?.has_transcript, data?.artifact?.status, data?.artifact?.transcript?.length]);

  const ensureArtifacts = useCallback(async () => {
    if (postPending.current) return;
    postPending.current = true;
    setBusy(true);
    setGenError(null);
    let keepBusy = false;
    try {
      const res = await fetch(`/api/lessons/${lessonId}/artifacts`, {
        method: "POST",
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Errore");
      if (json.status === "processing") {
        keepBusy = true;
        setData((d) =>
          d
            ? {
                ...d,
                artifact: {
                  transcript: json.transcript ?? d.artifact?.transcript ?? null,
                  has_transcript: Boolean(
                    json.transcript?.length || d.artifact?.has_transcript
                  ),
                  summary_md: json.summary_md ?? d.artifact?.summary_md ?? null,
                  status: "processing",
                  error: null,
                  progress: json.progress || d.artifact?.progress || null,
                },
              }
            : d
        );
        return;
      }
      setData((d) =>
        d
          ? {
              ...d,
              artifact: {
                transcript: json.transcript,
                has_transcript: Boolean(json.transcript?.length),
                summary_md: json.summary_md,
                status: "ready",
                error: null,
                progress: json.progress || {
                  stage: "done",
                  label: "Pronto",
                  percent: 100,
                  etaSeconds: 0,
                  startedAt: new Date().toISOString(),
                },
              },
            }
          : d
      );
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Generazione fallita";
      setGenError(msg);
      void load();
    } finally {
      postPending.current = false;
      if (!keepBusy) setBusy(false);
    }
  }, [lessonId, load]);

  useEffect(() => {
    if (!data?.lesson || autoTried) return;
    const art = data.artifact;
    if (art?.summary_md && art?.transcript?.length) return;

    if (art?.status === "processing") {
      setAutoTried(true);
      setBusy(true);
      const started = art.progress?.startedAt
        ? Date.parse(art.progress.startedAt)
        : 0;
      const age = started ? Date.now() - started : Number.POSITIVE_INFINITY;
      const stuckQueued =
        !art.progress?.stage ||
        art.progress.stage === "queued" ||
        art.progress.percent <= 3;
      // Previous run died mid-flight — kick a fresh generation.
      if (age > 75_000 || (stuckQueued && age > 12_000)) {
        void ensureArtifacts();
      }
      return;
    }

    setAutoTried(true);
    void ensureArtifacts();
  }, [data, autoTried, ensureArtifacts]);

  // If we stay stuck on "In coda" while polling, retry once more.
  useEffect(() => {
    const art = data?.artifact;
    if (!busy || art?.status !== "processing") return;
    const stage = art.progress?.stage;
    if (stage && stage !== "queued") return;
    const t = window.setTimeout(() => {
      if (!postPending.current) void ensureArtifacts();
    }, 18_000);
    return () => window.clearTimeout(t);
  }, [busy, data?.artifact, ensureArtifacts]);

  // Poll progress while generating so the timeline stays live.
  useEffect(() => {
    const processing =
      busy || data?.artifact?.status === "processing";
    if (!processing) return;
    const id = window.setInterval(() => {
      void load();
    }, 900);
    return () => window.clearInterval(id);
  }, [busy, data?.artifact?.status, load]);

  useEffect(() => {
    if (data?.artifact?.status === "ready" && busy) {
      if (!postPending.current) setBusy(false);
    }
    if (data?.artifact?.status === "failed") {
      setBusy(false);
      setGenError(data.artifact.error || "Generazione fallita");
    }
  }, [data?.artifact?.status, data?.artifact?.error, busy]);

  const onProgress = useCallback(
    (payload: { seconds: number; percent: number; completed: boolean }) => {
      const now = Date.now();
      if (now - lastSentAt.current < 4000) return;
      lastSentAt.current = now;
      void fetch("/api/progress", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lessonId,
          last_position_seconds: payload.seconds,
          video_percent: payload.percent,
          completed: payload.completed,
        }),
      });
    },
    [lessonId]
  );

  if (!data?.lesson && loadError) return <div className="app-empty"><h2>La lezione non è disponibile.</h2><p role="alert">{loadError}</p><Button onClick={() => void load()}>Riprova</Button></div>;

  if (!data?.lesson) {
    return (
      <div className="mx-auto max-w-5xl space-y-5" aria-label="Caricamento lezione" aria-busy="true"><div className="app-skeleton h-8 w-2/3" /><div className="app-skeleton aspect-video rounded-3xl" /><div className="app-skeleton h-44 rounded-3xl" /></div>
    );
  }

  const { lesson, artifact } = data;
  if (!lesson.youtube_id && !lesson.source_url) {
    return <p className="text-zinc-400">Questa lezione non ha un video.</p>;
  }

  const hasSummary = Boolean(artifact?.summary_md);
  const transcript = artifact?.transcript || [];
  const isYoutube = Boolean(lesson.youtube_id);
  const generating =
    busy || artifact?.status === "processing";
  const showTimeline =
    generating ||
    artifact?.status === "failed" ||
    Boolean(genError) ||
    (artifact?.progress &&
      artifact.progress.stage !== "done" &&
      !hasSummary);
  const timelineProgress =
    artifact?.progress ||
    (generating
      ? {
          stage: "queued" as const,
          label: "In coda",
          percent: 3,
          etaSeconds: isYoutube ? 25 : 55,
          startedAt: new Date().toISOString(),
          detail: isYoutube
            ? "Avvio caption YouTube…"
            : "Avvio trascrizione audio…",
        }
      : null);
  const resumeAt =
    data.progress && !data.progress.completed
      ? data.progress.last_position_seconds
      : null;

  return (
    <div className="watch-studio mx-auto max-w-5xl app-enter">
      <div className="mb-7 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <Link
            href={`/study/${lesson.enrollment_id}`}
            className="inline-flex items-center gap-1 text-[12px] font-medium text-zinc-500 transition hover:text-white"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            Torna al corso
          </Link>
          <h1 className="mt-2 text-xl font-semibold tracking-tight text-white md:text-2xl">
            {lesson.title}
          </h1>
          {lesson.author && (
            <p className="mt-1 text-sm text-zinc-500">{lesson.author}</p>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <Link href={`/practice/${lesson.id}`} className={buttonVariants({ variant: "ghost", size: "sm" })}>
              <Layers className="h-3.5 w-3.5" />
              Quiz
          </Link>
          <OpenTutorButton
            size="sm"
            variant="ghost"
            label="Tutor"
            className="text-zinc-400"
            lessonId={lesson.id}
            enrollmentId={lesson.enrollment_id}
          />
        </div>
      </div>

      {isYoutube ? (
        <StudyProLayout
          open={proNotes}
          onClose={() => setProNotes(false)}
          lessonId={lesson.id}
          lessonTitle={lesson.title}
          currentSeconds={seconds}
        >
          <VideoPlayer
            youtubeId={lesson.youtube_id!}
            lessonId={lesson.id}
            transcript={transcript}
            resumeAt={resumeAt}
            onProgress={onProgress}
            onTimeUpdate={setSeconds}
            proNotesActive={proNotes}
            onToggleProNotes={() => setProNotes((v) => !v)}
          />
        </StudyProLayout>
      ) : (
        <StudyProLayout
          open={proNotes}
          onClose={() => setProNotes(false)}
          lessonId={lesson.id}
          lessonTitle={lesson.title}
          currentSeconds={seconds}
        >
          <MediaPlayer
            src={lesson.source_url!}
            lessonId={lesson.id}
            transcript={transcript}
            resumeAt={resumeAt}
            onProgress={onProgress}
            onTimeUpdate={setSeconds}
            proNotesActive={proNotes}
            onToggleProNotes={() => setProNotes((v) => !v)}
          />
        </StudyProLayout>
      )}

      <div className="watch-materials mt-9">
        <div className="app-segmented mb-5" role="group" aria-label="Materiali della lezione">
          {(
            [
              ["summary", "Riassunto"],
              ["transcript", "Trascrizione"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              aria-pressed={tab === id}
              className={cn(
                "rounded-full px-4 py-1.5 text-[13px] font-medium transition",
                tab === id
                  ? "bg-white text-black"
                  : "text-zinc-500 hover:text-zinc-300"
              )}
            >
              {label}
            </button>
          ))}
        </div>

        {tab === "summary" ? (
          <div className="watch-summary">
            {hasSummary ? (
              <>
                <SummaryExportBar
                  lessonId={lesson.id}
                  markdown={artifact!.summary_md!}
                  title={lesson.title}
                />
                <div className="prose-apprendimy max-w-none">
                  <ReactMarkdown components={{ a: ({ children, ...props }) => <a {...props} target="_blank" rel="noopener noreferrer">{children}</a> }}>{artifact!.summary_md!}</ReactMarkdown>
                </div>
              </>
            ) : showTimeline ? (
              <>
                <TranscriptionTimeline
                  progress={timelineProgress}
                  kind={isYoutube ? "youtube" : "media"}
                  error={genError || artifact?.error}
                />
                {(genError || artifact?.status === "failed") && (
                  <div className="mt-3 flex justify-end">
                    <Button
                      size="sm"
                      onClick={() => void ensureArtifacts()}
                      disabled={busy}
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      Riprova
                    </Button>
                  </div>
                )}
              </>
            ) : (
              <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm font-medium text-zinc-200">
                    Nessun riassunto ancora
                  </p>
                  <p className="mt-1 text-xs text-zinc-500">
                    {isYoutube
                      ? "Dalle caption pubbliche del video"
                      : "Dalla trascrizione audio del file"}
                  </p>
                </div>
                <Button
                  onClick={() => void ensureArtifacts()}
                  disabled={generating}
                >
                  <Sparkles className="h-4 w-4" />
                  Genera
                </Button>
              </div>
            )}
          </div>
        ) : (
          <TranscriptPanel
            transcript={transcript}
            currentSeconds={seconds}
            generating={generating}
            onGenerate={() => void ensureArtifacts()}
            emptySlot={
              showTimeline ? (
                <>
                  <TranscriptionTimeline
                    progress={timelineProgress}
                    kind={isYoutube ? "youtube" : "media"}
                    error={genError || artifact?.error}
                  />
                  {(genError || artifact?.status === "failed") && (
                    <div className="mt-3 flex justify-end">
                      <Button
                        size="sm"
                        onClick={() => void ensureArtifacts()}
                        disabled={busy}
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        Riprova
                      </Button>
                    </div>
                  )}
                </>
              ) : undefined
            }
            onSeek={(s) => {
              window.dispatchEvent(
                new CustomEvent("apprendimy:player-seek", { detail: s })
              );
            }}
          />
        )}
      </div>
    </div>
  );
}
