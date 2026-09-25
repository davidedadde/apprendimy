"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence } from "framer-motion";
import {
  Captions,
  CaptionsOff,
  Maximize2,
  Minimize2,
  Pause,
  PictureInPicture2,
  Pencil,
  Play,
  RotateCcw,
  RotateCw,
  Settings2,
  Volume2,
  VolumeX,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { TranscriptCue } from "@/lib/types";
import {
  useCaptions,
  useFullscreen,
  usePlayerKeys,
  usePlayerUi,
} from "@/components/player/hooks";
import {
  CaptionOverlay,
  CenterPlay,
  ResumeToast,
  SeekFlash,
  ShortcutsSheet,
} from "@/components/player/overlays";
import { Row, Section, SettingsMenu, Switch } from "@/components/player/settings-menu";
import { Ctrl, cueAt, fmt } from "@/components/player/shared";
import { Timeline, type TimelinePreview } from "@/components/player/timeline";

/** Native HTML5 / direct media URL player */
export function MediaPlayer({
  src,
  lessonId,
  transcript = [],
  resumeAt,
  onProgress,
  onTimeUpdate,
  proNotesActive,
  onToggleProNotes,
}: {
  src: string;
  lessonId?: string;
  transcript?: TranscriptCue[];
  resumeAt?: number | null;
  onProgress?: (payload: {
    seconds: number;
    percent: number;
    completed: boolean;
  }) => void;
  onTimeUpdate?: (seconds: number) => void;
  proNotesActive?: boolean;
  onToggleProNotes?: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const shellRef = useRef<HTMLDivElement>(null);

  const [playing, setPlaying] = useState(false);
  const playingRef = useRef(false);
  playingRef.current = playing;
  const [started, setStarted] = useState(false);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(0);
  const [buffered, setBuffered] = useState(0);
  const [muted, setMuted] = useState(false);
  const [scrubbing, setScrubbing] = useState(false);
  const [resumeDismissed, setResumeDismissed] = useState(false);
  const [pip, setPip] = useState(false);
  const [nativeTracks, setNativeTracks] = useState<
    { label: string; lang: string; index: number }[]
  >([]);
  const [nativeTrackIdx, setNativeTrackIdx] = useState<number | null>(null);
  const [loop, setLoop] = useState(false);

  const onProgressRef = useRef(onProgress);
  const onTimeRef = useRef(onTimeUpdate);
  onProgressRef.current = onProgress;
  onTimeRef.current = onTimeUpdate;

  const ui = usePlayerUi(playingRef);
  const cc = useCaptions({ lessonId, transcript, youtube: false });
  const fs = useFullscreen(shellRef);

  const isDirect =
    /\.(mp4|webm|ogg|m3u8|mov)(\?|$)/i.test(src) || src.startsWith("blob:");
  const [pipSupported, setPipSupported] = useState(false);
  useEffect(() => { setPipSupported(Boolean(document.pictureInPictureEnabled)); }, []);

  /* ---------------- Element events ---------------- */
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;

    const onTime = () => {
      if (!scrubbing) setCurrent(v.currentTime);
      onTimeRef.current?.(v.currentTime);
      if (v.duration > 0 && !v.paused) {
        onProgressRef.current?.({
          seconds: v.currentTime,
          percent: (v.currentTime / v.duration) * 100,
          completed: v.currentTime / v.duration > 0.95,
        });
      }
    };
    const onMeta = () => {
      setDuration(v.duration || 0);
      const tracks: { label: string; lang: string; index: number }[] = [];
      for (let i = 0; i < v.textTracks.length; i++) {
        const t = v.textTracks[i];
        if (t.kind === "subtitles" || t.kind === "captions") {
          tracks.push({
            label: t.label || t.language || `Traccia ${i + 1}`,
            lang: t.language,
            index: i,
          });
          t.mode = "hidden"; // we render ourselves
        }
      }
      setNativeTracks(tracks);
    };
    const onProgressEv = () => {
      try {
        const b = v.buffered;
        if (b.length) setBuffered(b.end(b.length - 1));
      } catch {
        /* ignore */
      }
    };
    const onPlay = () => {
      setPlaying(true);
      setStarted(true);
      setResumeDismissed(true);
    };
    const onPause = () => setPlaying(false);
    const onEnded = () => {
      setPlaying(false);
      onProgressRef.current?.({
        seconds: v.duration,
        percent: 100,
        completed: true,
      });
    };
    const onEnterPip = () => setPip(true);
    const onLeavePip = () => setPip(false);

    v.addEventListener("timeupdate", onTime);
    v.addEventListener("loadedmetadata", onMeta);
    v.addEventListener("durationchange", onMeta);
    v.addEventListener("progress", onProgressEv);
    v.addEventListener("play", onPlay);
    v.addEventListener("pause", onPause);
    v.addEventListener("ended", onEnded);
    v.addEventListener("enterpictureinpicture", onEnterPip);
    v.addEventListener("leavepictureinpicture", onLeavePip);
    if (v.readyState >= 1) onMeta();
    onProgressEv();
    return () => {
      v.removeEventListener("timeupdate", onTime);
      v.removeEventListener("loadedmetadata", onMeta);
      v.removeEventListener("durationchange", onMeta);
      v.removeEventListener("progress", onProgressEv);
      v.removeEventListener("play", onPlay);
      v.removeEventListener("pause", onPause);
      v.removeEventListener("ended", onEnded);
      v.removeEventListener("enterpictureinpicture", onEnterPip);
      v.removeEventListener("leavepictureinpicture", onLeavePip);
    };
  }, [src, scrubbing]);

  // Rate / loop sync
  useEffect(() => {
    const v = videoRef.current;
    if (v) v.playbackRate = ui.rate;
  }, [ui.rate]);
  useEffect(() => {
    const v = videoRef.current;
    if (v) v.loop = loop;
  }, [loop]);

  // Native track cue polling (when a native track is chosen)
  const [nativeCueText, setNativeCueText] = useState<string | null>(null);
  useEffect(() => {
    const v = videoRef.current;
    if (!v || nativeTrackIdx === null) {
      setNativeCueText(null);
      return;
    }
    const track = v.textTracks[nativeTrackIdx];
    if (!track) return;
    track.mode = "hidden";
    const update = () => {
      const active = track.activeCues;
      if (!active || !active.length) {
        setNativeCueText(null);
        return;
      }
      const txt = Array.from(active)
        .map((c) => (c as VTTCue).text?.replace(/<[^>]+>/g, "") || "")
        .join("\n");
      setNativeCueText(txt || null);
    };
    track.addEventListener("cuechange", update);
    update();
    return () => track.removeEventListener("cuechange", update);
  }, [nativeTrackIdx, nativeTracks]);

  /* ---------------- Actions ---------------- */
  const toggle = useCallback(() => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) void v.play();
    else v.pause();
    ui.bumpUi();
  }, [ui]);

  const seekTo = useCallback(
    (s: number) => {
      const v = videoRef.current;
      if (!v) return;
      const clamped = Math.max(0, Math.min(v.duration || Infinity, s));
      v.currentTime = clamped;
      setCurrent(clamped);
      setStarted(true);
      ui.bumpUi();
    },
    [ui]
  );

  const seekBy = useCallback(
    (delta: number) => {
      const v = videoRef.current;
      if (!v) return;
      seekTo(v.currentTime + delta);
      if (Math.abs(delta) >= 1) ui.flashSeek(delta);
    },
    [seekTo, ui]
  );

  const toggleMute = useCallback(() => {
    const v = videoRef.current;
    if (!v) return;
    v.muted = !v.muted;
    setMuted(v.muted);
    ui.bumpUi();
  }, [ui]);

  const togglePip = useCallback(async () => {
    const v = videoRef.current;
    if (!v || !pipSupported) return;
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else {
        await v.requestPictureInPicture();
      }
    } catch {
      /* ignore */
    }
  }, [pipSupported]);

  useEffect(() => {
    const onSeek = (e: Event) => {
      const seconds = (e as CustomEvent<number>).detail;
      if (typeof seconds !== "number") return;
      seekTo(seconds);
      void videoRef.current?.play();
    };
    window.addEventListener("apprendimy:player-seek", onSeek);
    return () => window.removeEventListener("apprendimy:player-seek", onSeek);
  }, [seekTo]);

  usePlayerKeys({
    toggle,
    seekBy,
    seekRatio: (r) => duration && seekTo(r * duration),
    stepFrame: (dir) => {
      const v = videoRef.current;
      if (!v) return;
      v.pause();
      seekTo(v.currentTime + dir / 30);
    },
    rate: (dir) => ui.stepRate(dir),
    captions: () => cc.setEnabled(!cc.enabled),
    mute: toggleMute,
    fullscreen: fs.toggle,
    pip: pipSupported ? () => void togglePip() : undefined,
    shortcuts: () => ui.setShortcutsOpen((v) => !v),
    escape: () => {
      ui.setSettingsOpen(false);
      ui.setShortcutsOpen(false);
    },
  });

  /* ---------------- Derived ---------------- */
  const captionText = useMemo(() => {
    if (!cc.enabled) return null;
    if (nativeTrackIdx !== null) return nativeCueText;
    return cueAt(cc.cues, current)?.text ?? null;
  }, [cc.enabled, cc.cues, current, nativeTrackIdx, nativeCueText]);

  const captionsAvailable = cc.cues.length > 0 || nativeTracks.length > 0;

  const preview: TimelinePreview = useMemo(
    () => (isDirect ? { kind: "video", src } : null),
    [isDirect, src]
  );

  const showResume =
    duration > 0 &&
    !started &&
    !resumeDismissed &&
    typeof resumeAt === "number" &&
    resumeAt > 8 &&
    resumeAt < duration * 0.95;

  useEffect(() => {
    if (!showResume) return;
    const t = window.setTimeout(() => setResumeDismissed(true), 9000);
    return () => window.clearTimeout(t);
  }, [showResume]);

  const controlsVisible = ui.uiVisible || !playing;

  if (!isDirect) {
    return (
      <div className="overflow-hidden rounded-[1.5rem] border border-white/10 bg-[#111] p-8 text-center">
        <p className="text-sm text-zinc-400">
          Questo link non è un file video diretto. Aprilo nel player esterno.
        </p>
        <a
          href={src}
          target="_blank"
          rel="noreferrer"
          className="mt-4 inline-flex rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-black"
        >
          Apri media
        </a>
        <div className="mt-6 overflow-hidden rounded-xl border border-white/10">
          <iframe
            src={src}
            title="Media"
            className="aspect-video w-full bg-black"
            allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
            allowFullScreen
          />
        </div>
      </div>
    );
  }

  return (
    <div
      ref={shellRef}
      className={cn(
        "group/player relative overflow-hidden bg-black ring-1 ring-white/[0.08]",
        fs.isFs ? "rounded-none" : "rounded-[1.5rem]",
        proNotesActive && "is-pro-notes"
      )}
      onMouseMove={ui.bumpUi}
      onDoubleClick={(e) => {
        if ((e.target as HTMLElement).closest("[data-controls]")) return;
        fs.toggle();
      }}
    >
      <div
        className={cn(
          "relative w-full bg-black aspect-video",
          fs.isFs && "h-screen aspect-auto",
          playing && !controlsVisible && "cursor-none"
        )}
      >
        <video
          ref={videoRef}
          src={src}
          className="absolute inset-0 h-full w-full object-contain"
          playsInline
          preload="metadata"
          onClick={() => {
            if (ui.settingsOpen) {
              ui.setSettingsOpen(false);
              return;
            }
            toggle();
          }}
        />

        <CenterPlay visible={!started || (!playing && controlsVisible)} />
        <SeekFlash delta={ui.flash.delta} token={ui.flash.token} />

        <AnimatePresence>
          {showResume && (
            <ResumeToast
              seconds={resumeAt!}
              onResume={() => {
                seekTo(resumeAt!);
                void videoRef.current?.play();
              }}
              onDismiss={() => setResumeDismissed(true)}
            />
          )}
        </AnimatePresence>

        <CaptionOverlay text={captionText} raised={controlsVisible} />

        <div
          data-controls
          className={cn(
            "absolute inset-x-0 bottom-0 z-[6] px-4 pb-3 pt-14 transition-opacity duration-200 sm:px-5",
            "bg-gradient-to-t from-black/95 via-black/60 to-transparent",
            controlsVisible ? "opacity-100" : "pointer-events-none opacity-0"
          )}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="mb-3">
            <Timeline
              current={current}
              duration={duration}
              buffered={buffered}
              cues={cc.cues}
              preview={preview}
              onSeek={seekTo}
              onScrubbingChange={setScrubbing}
              onHoverChange={ui.setHoverTimeline}
            />
          </div>

          <div className="flex items-center gap-1">
            <Ctrl onClick={() => seekBy(-10)} label="Indietro 10s">
              <RotateCcw className="h-4 w-4" />
            </Ctrl>
            <button
              type="button"
              onClick={toggle}
              className="mx-0.5 flex h-9 w-9 items-center justify-center rounded-full bg-white text-black transition hover:scale-105 active:scale-95"
              aria-label={playing ? "Pausa" : "Play"}
            >
              {playing ? (
                <Pause className="h-4 w-4 fill-current" />
              ) : (
                <Play className="h-4 w-4 fill-current pl-0.5" />
              )}
            </button>
            <Ctrl onClick={() => seekBy(10)} label="Avanti 10s">
              <RotateCw className="h-4 w-4" />
            </Ctrl>
            <Ctrl onClick={toggleMute} label={muted ? "Attiva audio" : "Muto"}>
              {muted ? (
                <VolumeX className="h-4 w-4" />
              ) : (
                <Volume2 className="h-4 w-4" />
              )}
            </Ctrl>

            <span className="ml-2 font-mono text-[11px] tabular-nums text-white/70">
              {fmt(current)}
              <span className="text-white/30"> / </span>
              {fmt(duration)}
            </span>

            <div className="ml-auto flex items-center gap-0.5">
              {ui.rate !== 1 && (
                <button
                  type="button"
                  onClick={() => ui.setRate(1)}
                  title="Torna a 1×"
                  className="h-8 rounded-full px-2.5 font-mono text-[11px] text-white/80 hover:bg-white/10 hover:text-white"
                >
                  {ui.rate}×
                </button>
              )}
              <Ctrl
                onClick={() => cc.setEnabled(!cc.enabled)}
                label="Sottotitoli"
                active={cc.enabled && captionsAvailable}
              >
                {cc.enabled ? (
                  <Captions className="h-4 w-4" />
                ) : (
                  <CaptionsOff className="h-4 w-4" />
                )}
              </Ctrl>
              {pipSupported && (
                <Ctrl
                  onClick={() => void togglePip()}
                  label="Picture in Picture"
                  active={pip}
                >
                  <PictureInPicture2 className="h-4 w-4" />
                </Ctrl>
              )}
              <Ctrl
                onClick={() => {
                  ui.setSettingsOpen((v) => !v);
                  void cc.loadCatalog();
                }}
                label="Impostazioni"
                active={ui.settingsOpen}
              >
                <Settings2 className="h-4 w-4" />
              </Ctrl>
              {onToggleProNotes && (
                <Ctrl
                  onClick={onToggleProNotes}
                  label={
                    proNotesActive
                      ? "Chiudi note pro"
                      : "Apri note pro"
                  }
                  active={proNotesActive}
                >
                  <Pencil className="h-4 w-4" />
                </Ctrl>
              )}
              <Ctrl
                onClick={fs.toggle}
                label={fs.isFs ? "Esci da schermo intero" : "Schermo intero"}
              >
                {fs.isFs ? (
                  <Minimize2 className="h-4 w-4" />
                ) : (
                  <Maximize2 className="h-4 w-4" />
                )}
              </Ctrl>
            </div>
          </div>
        </div>

        <SettingsMenu
          open={ui.settingsOpen}
          onClose={() => ui.setSettingsOpen(false)}
          rate={ui.rate}
          onRate={ui.setRate}
          captions={{
            ...cc.state,
            available: captionsAvailable,
            sourceLabel:
              nativeTrackIdx !== null ? "Traccia del file" : "Dalla trascrizione",
          }}
          onShowShortcuts={() => ui.setShortcutsOpen(true)}
          extra={
            <>
              {nativeTracks.length > 0 && cc.enabled && (
                <Section title="Sorgente sottotitoli">
                  <Row
                    label="Trascrizione"
                    hint={cc.cues.length ? undefined : "Non disponibile"}
                    onClick={() => setNativeTrackIdx(null)}
                    right={
                      nativeTrackIdx === null ? (
                        <span className="h-2 w-2 rounded-full bg-accent" />
                      ) : null
                    }
                  />
                  {nativeTracks.map((t) => (
                    <Row
                      key={t.index}
                      label={t.label}
                      hint={t.lang || undefined}
                      onClick={() => setNativeTrackIdx(t.index)}
                      right={
                        nativeTrackIdx === t.index ? (
                          <span className="h-2 w-2 rounded-full bg-accent" />
                        ) : null
                      }
                    />
                  ))}
                </Section>
              )}
              <Section title="Riproduzione">
                <Row
                  label="Ripeti"
                  right={<Switch checked={loop} onChange={setLoop} />}
                />
              </Section>
            </>
          }
        />

        <ShortcutsSheet
          open={ui.shortcutsOpen}
          onClose={() => ui.setShortcutsOpen(false)}
          hidePip={!pipSupported}
        />
      </div>
    </div>
  );
}
