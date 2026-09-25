"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { AnimatePresence } from "framer-motion";
import {
  Search,
  Check,
  Copy,
  Crosshair,
  X,
  Captions,
  CaptionsOff,
  ExternalLink,
  Maximize2,
  Minimize2,
  Pause,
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
import { SettingsMenu } from "@/components/player/settings-menu";
import { Ctrl, cueAt, fmt } from "@/components/player/shared";
import { Timeline, type TimelinePreview } from "@/components/player/timeline";

declare global {
  interface Window {
    YT?: {
      Player: new (
        el: HTMLElement | string,
        opts: Record<string, unknown>
      ) => YTPlayer;
      PlayerState: {
        UNSTARTED: number;
        ENDED: number;
        PLAYING: number;
        PAUSED: number;
        BUFFERING: number;
        CUED: number;
      };
    };
    onYouTubeIframeAPIReady?: () => void;
  }
}

type YTPlayer = {
  playVideo: () => void;
  pauseVideo: () => void;
  seekTo: (seconds: number, allowSeek: boolean) => void;
  getCurrentTime: () => number;
  getDuration: () => number;
  getPlayerState: () => number;
  getVideoLoadedFraction: () => number;
  mute: () => void;
  unMute: () => void;
  isMuted: () => boolean;
  setPlaybackRate: (rate: number) => void;
  getPlaybackRate: () => number;
  setSize?: (width: number, height: number) => void;
  destroy: () => void;
  loadModule?: (name: string) => void;
  unloadModule?: (name: string) => void;
  setOption?: (module: string, option: string, value: unknown) => void;
};

/** Kill YouTube's own CC so only our CaptionOverlay shows. */
function disableNativeYtCaptions(player: YTPlayer | null | undefined) {
  if (!player) return;
  try {
    player.unloadModule?.("captions");
  } catch {
    /* ignore */
  }
  try {
    player.loadModule?.("captions");
    player.setOption?.("captions", "track", {});
  } catch {
    /* ignore */
  }
}

function loadYT(): Promise<void> {
  return new Promise((resolve) => {
    if (window.YT?.Player) {
      resolve();
      return;
    }
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prev?.();
      resolve();
    };
    if (!document.getElementById("yt-iframe-api")) {
      const tag = document.createElement("script");
      tag.id = "yt-iframe-api";
      tag.src = "https://www.youtube.com/iframe_api";
      document.body.appendChild(tag);
    }
  });
}

export function VideoPlayer({
  youtubeId,
  lessonId,
  transcript,
  resumeAt,
  onProgress,
  onTimeUpdate,
  proNotesActive,
  onToggleProNotes,
}: {
  youtubeId: string;
  lessonId?: string;
  transcript: TranscriptCue[];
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
  const hostRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const shellRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<YTPlayer | null>(null);

  const [ready, setReady] = useState(false);
  const [started, setStarted] = useState(false);
  const [playing, setPlaying] = useState(false);
  const playingRef = useRef(false);
  playingRef.current = playing;
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(0);
  const [buffered, setBuffered] = useState(0);
  const [muted, setMuted] = useState(false);
  const [scrubbing, setScrubbing] = useState(false);
  const [resumeDismissed, setResumeDismissed] = useState(false);
  /** Crop top/bottom to hide YT chrome. Restores full frame after 4s of play. */
  const [chromeZoom, setChromeZoom] = useState(true);
  /** Real content aspect (width/height), default 16/9 until probed. */
  const [aspect, setAspect] = useState(16 / 9);

  const onProgressRef = useRef(onProgress);
  const onTimeRef = useRef(onTimeUpdate);
  onProgressRef.current = onProgress;
  onTimeRef.current = onTimeUpdate;

  const ui = usePlayerUi(playingRef);
  const cc = useCaptions({ lessonId, transcript, youtube: true });
  const fs = useFullscreen(shellRef);

  /* Probe real video aspect via poster (falls back to 16/9). */
  useEffect(() => {
    let cancelled = false;
    const probe = (src: string) =>
      new Promise<{ w: number; h: number } | null>((resolve) => {
        const img = new Image();
        img.onload = () => {
          if (img.naturalWidth > 0 && img.naturalHeight > 0) {
            resolve({ w: img.naturalWidth, h: img.naturalHeight });
          } else resolve(null);
        };
        img.onerror = () => resolve(null);
        img.src = src;
      });

    void (async () => {
      // Prefer maxres; if YouTube serves the 120x90 placeholder, try hq.
      const max = await probe(
        `https://i.ytimg.com/vi/${youtubeId}/maxresdefault.jpg`
      );
      if (cancelled) return;
      if (max && max.w >= 480 && max.w / max.h > 1.2) {
        setAspect(max.w / max.h);
        return;
      }
      const hq = await probe(
        `https://i.ytimg.com/vi/${youtubeId}/hqdefault.jpg`
      );
      if (cancelled || !hq) return;
      // hqdefault is often 480×360 with letterbox bars — only use if not 4:3 placeholder
      if (hq.w / hq.h > 1.45) setAspect(hq.w / hq.h);
    })();

    return () => {
      cancelled = true;
    };
  }, [youtubeId]);

  /* Keep iframe pixel size in sync with the stage (avoids side gaps). */
  useEffect(() => {
    if (!ready) return;
    const stage = stageRef.current;
    const player = playerRef.current;
    if (!stage || !player?.setSize) return;

    const sync = () => {
      const w = Math.round(stage.clientWidth);
      const h = Math.round(stage.clientHeight);
      if (w > 0 && h > 0) player.setSize?.(w, h);
    };
    sync();
    const ro = new ResizeObserver(sync);
    ro.observe(stage);
    return () => ro.disconnect();
  }, [ready, aspect]);

  /* Pause → crop top/bottom. Play → dezoom + hide center pause after 4s. */
  useEffect(() => {
    if (!playing) {
      setChromeZoom(true);
      return;
    }
    const t = window.setTimeout(() => setChromeZoom(false), 4_000);
    return () => window.clearTimeout(t);
  }, [playing]);

  /* ---------------- YouTube bootstrap ---------------- */
  useEffect(() => {
    let cancelled = false;
    void loadYT().then(() => {
      if (cancelled || !hostRef.current || !window.YT) return;
      playerRef.current = new window.YT.Player(hostRef.current, {
        videoId: youtubeId,
        width: "100%",
        height: "100%",
        playerVars: {
          autoplay: 0,
          controls: 0,
          disablekb: 1,
          fs: 0,
          iv_load_policy: 3,
          modestbranding: 1,
          playsinline: 1,
          rel: 0,
          cc_load_policy: 0,
          showinfo: 0,
          origin:
            typeof window !== "undefined" ? window.location.origin : undefined,
        },
        events: {
          onReady: () => {
            setReady(true);
            const p = playerRef.current;
            setDuration(p?.getDuration?.() || 0);
            disableNativeYtCaptions(p);
            try {
              p?.setPlaybackRate(ui.rate);
            } catch {
              /* ignore */
            }
          },
          onStateChange: (e: { data: number }) => {
            const YT = window.YT!;
            // Don't treat BUFFERING as pause — that was resetting the dezoom timer.
            if (e.data === YT.PlayerState.PLAYING) {
              setPlaying(true);
              setStarted(true);
              setResumeDismissed(true);
              disableNativeYtCaptions(playerRef.current);
            } else if (
              e.data === YT.PlayerState.PAUSED ||
              e.data === YT.PlayerState.ENDED
            ) {
              setPlaying(false);
            }
            if (e.data === YT.PlayerState.ENDED) {
              onProgressRef.current?.({
                seconds: playerRef.current?.getDuration() || 0,
                percent: 100,
                completed: true,
              });
            }
          },
        },
      });
    });
    return () => {
      cancelled = true;
      playerRef.current?.destroy();
      playerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [youtubeId]);

  /* ---------------- Polling ---------------- */
  useEffect(() => {
    if (!ready) return;
    const id = window.setInterval(() => {
      const p = playerRef.current;
      if (!p) return;
      const t = p.getCurrentTime?.() || 0;
      const d = p.getDuration?.() || 0;
      if (!scrubbing) setCurrent(t);
      setDuration(d);
      try {
        setBuffered((p.getVideoLoadedFraction?.() || 0) * d);
      } catch {
        /* ignore */
      }
      onTimeRef.current?.(t);
      if (d > 0 && playingRef.current) {
        onProgressRef.current?.({
          seconds: t,
          percent: (t / d) * 100,
          completed: t / d > 0.95,
        });
      }
    }, 250);
    return () => window.clearInterval(id);
  }, [ready, scrubbing]);

  /* ---------------- Rate sync ---------------- */
  useEffect(() => {
    if (!ready) return;
    try {
      playerRef.current?.setPlaybackRate(ui.rate);
    } catch {
      /* ignore */
    }
  }, [ready, ui.rate]);

  /* ---------------- Actions ---------------- */
  const play = useCallback(() => {
    playerRef.current?.playVideo();
    setStarted(true);
    ui.bumpUi();
  }, [ui]);

  const toggle = useCallback(() => {
    const p = playerRef.current;
    if (!p || !window.YT) return;
    if (p.getPlayerState() === window.YT.PlayerState.PLAYING) p.pauseVideo();
    else p.playVideo();
    ui.bumpUi();
  }, [ui]);

  const seekTo = useCallback(
    (s: number) => {
      const p = playerRef.current;
      if (!p) return;
      const clamped = Math.max(0, Math.min(duration || Infinity, s));
      p.seekTo(clamped, true);
      setCurrent(clamped);
      setStarted(true);
      ui.bumpUi();
    },
    [duration, ui]
  );

  const seekBy = useCallback(
    (delta: number) => {
      seekTo(current + delta);
      if (Math.abs(delta) >= 1) ui.flashSeek(delta);
    },
    [current, seekTo, ui]
  );

  const toggleMute = useCallback(() => {
    const p = playerRef.current;
    if (!p) return;
    if (p.isMuted()) {
      p.unMute();
      setMuted(false);
    } else {
      p.mute();
      setMuted(true);
    }
    ui.bumpUi();
  }, [ui]);

  // External seek (transcript panel)
  useEffect(() => {
    const onSeek = (e: Event) => {
      const seconds = (e as CustomEvent<number>).detail;
      if (typeof seconds !== "number") return;
      seekTo(seconds);
      playerRef.current?.playVideo();
    };
    window.addEventListener("apprendimy:player-seek", onSeek);
    return () => window.removeEventListener("apprendimy:player-seek", onSeek);
  }, [seekTo]);

  usePlayerKeys({
    toggle,
    seekBy,
    seekRatio: (r) => duration && seekTo(r * duration),
    stepFrame: (dir) => {
      if (playingRef.current) playerRef.current?.pauseVideo();
      seekTo(current + dir / 30);
    },
    rate: (dir) => ui.stepRate(dir),
    captions: () => cc.setEnabled(!cc.enabled),
    mute: toggleMute,
    fullscreen: fs.toggle,
    shortcuts: () => ui.setShortcutsOpen((v) => !v),
    escape: () => {
      ui.setSettingsOpen(false);
      ui.setShortcutsOpen(false);
    },
  });

  // Opening notes used to unmask YouTube's native CC — force them off again.
  useEffect(() => {
    if (!ready) return;
    disableNativeYtCaptions(playerRef.current);
  }, [ready, proNotesActive]);

  /* ---------------- Derived ---------------- */
  const activeCue = useMemo(
    () => (cc.enabled ? cueAt(cc.cues, current) : null),
    [cc.enabled, cc.cues, current]
  );

  const poster = `https://i.ytimg.com/vi/${youtubeId}/maxresdefault.jpg`;
  const youtubeWatchUrl = `https://www.youtube.com/watch?v=${youtubeId}`;
  const preview: TimelinePreview = useMemo(
    () => ({
      kind: "image",
      srcFor: (_s, ratio) => {
        const idx = ratio < 1 / 3 ? 1 : ratio < 2 / 3 ? 2 : 3;
        return `https://i.ytimg.com/vi/${youtubeId}/hq${idx}.jpg`;
      },
    }),
    [youtubeId]
  );

  const showResume =
    ready &&
    !started &&
    !resumeDismissed &&
    typeof resumeAt === "number" &&
    resumeAt > 8 &&
    duration > 0 &&
    resumeAt < duration * 0.95;

  useEffect(() => {
    if (!showResume) return;
    const t = window.setTimeout(() => setResumeDismissed(true), 9000);
    return () => window.clearTimeout(t);
  }, [showResume]);

  const controlsVisible = ui.uiVisible || !playing;

  return (
    <div
      ref={shellRef}
      className={cn(
        "group/player relative overflow-hidden bg-black ring-1 ring-white/[0.08]",
        fs.isFs ? "rounded-none" : "rounded-[1.5rem]",
        proNotesActive && "is-pro-notes"
      )}
      style={
        {
          "--player-aspect": String(aspect),
        } as CSSProperties
      }
      onMouseMove={ui.bumpUi}
      onMouseLeave={() => {
        if (playing) ui.bumpUi();
      }}
      onDoubleClick={(e) => {
        if ((e.target as HTMLElement).closest("[data-controls]")) return;
        fs.toggle();
      }}
    >
      <div
        ref={stageRef}
        className={cn(
          "relative w-full overflow-hidden bg-black",
          fs.isFs && "h-screen",
          playing && !controlsVisible && "cursor-none"
        )}
        style={
          fs.isFs
            ? undefined
            : { aspectRatio: String(aspect) }
        }
      >
        {/*
          Taglio alto/basso (niente scale): wrapper più alto + shift, clipped dal stage.
          Pausa → taglio; dopo 4s di play → frame intero.
        */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div
            className="absolute left-0 w-full will-change-[top,height]"
            style={{
              height: chromeZoom ? "124%" : "100%",
              top: chromeZoom ? "-12%" : "0%",
              transition:
                "height 700ms cubic-bezier(0.22, 1, 0.36, 1), top 700ms cubic-bezier(0.22, 1, 0.36, 1)",
            }}
          >
            <div
              ref={hostRef}
              className="h-full w-full [&_iframe]:h-full [&_iframe]:w-full"
            />
          </div>
        </div>

        {/* Poster until first play */}
        {!started && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={poster}
            alt=""
            className="absolute inset-0 z-[2] h-full w-full object-cover"
            onError={(e) => {
              (e.target as HTMLImageElement).src =
                `https://i.ytimg.com/vi/${youtubeId}/hqdefault.jpg`;
            }}
          />
        )}

        {/* Click catcher */}
        <button
          type="button"
          className="absolute inset-0 z-[3]"
          aria-label={playing ? "Pausa" : "Play"}
          onClick={() => {
            if (ui.settingsOpen) {
              ui.setSettingsOpen(false);
              return;
            }
            toggle();
          }}
        />

        <CenterPlay
          visible={
            !started ||
            (!playing && controlsVisible) ||
            (playing && chromeZoom)
          }
          icon={playing ? "pause" : "play"}
        />
        <SeekFlash delta={ui.flash.delta} token={ui.flash.token} />

        <AnimatePresence>
          {showResume && (
            <ResumeToast
              seconds={resumeAt!}
              onResume={() => {
                seekTo(resumeAt!);
                play();
              }}
              onDismiss={() => setResumeDismissed(true)}
            />
          )}
        </AnimatePresence>

        {started && (
          <CaptionOverlay
            text={activeCue?.text ?? null}
            raised={controlsVisible}
          />
        )}

        {/* Controls */}
        <div
          data-controls
          className={cn(
            "absolute inset-x-0 bottom-0 z-[6] px-4 pb-3 pt-14 transition-opacity duration-200 sm:px-5",
            "bg-gradient-to-t from-black via-black/70 to-transparent",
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
                active={cc.enabled && cc.cues.length > 0}
              >
                {cc.enabled ? (
                  <Captions className="h-4 w-4" />
                ) : (
                  <CaptionsOff className="h-4 w-4" />
                )}
              </Ctrl>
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
              <a
                href={youtubeWatchUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Apri su YouTube"
                title="Apri su YouTube"
                className="player-control flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white/70 transition-colors hover:bg-white/10 hover:text-white"
                onClick={(e) => e.stopPropagation()}
              >
                <ExternalLink className="h-4 w-4" />
              </a>
              {onToggleProNotes && (
                <Ctrl
                  onClick={() => {
                    disableNativeYtCaptions(playerRef.current);
                    onToggleProNotes();
                  }}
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
          captions={cc.state}
          onShowShortcuts={() => ui.setShortcutsOpen(true)}
        />

        <ShortcutsSheet
          open={ui.shortcutsOpen}
          onClose={() => ui.setShortcutsOpen(false)}
          hidePip
        />
      </div>
    </div>
  );
}

function transcriptToPlainText(transcript: TranscriptCue[]) {
  return transcript
    .map((cue) => cue.text.trim())
    .filter(Boolean)
    .join(" ");
}

/** Compact transcript list for below-player layout */
export function TranscriptPanel({
  transcript,
  currentSeconds,
  generating,
  onGenerate,
  onSeek,
  emptySlot,
}: {
  transcript: TranscriptCue[];
  currentSeconds: number;
  generating?: boolean;
  onGenerate?: () => void;
  onSeek: (seconds: number) => void;
  emptySlot?: React.ReactNode;
}) {
  const listRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const [follow, setFollow] = useState(true);
  const [copied, setCopied] = useState(false);
  const activeCueIndex = useMemo(() => {
    let idx = -1;
    for (let i = 0; i < transcript.length; i++) {
      if (currentSeconds >= transcript[i].start) idx = i;
      else break;
    }
    return idx;
  }, [currentSeconds, transcript]);
  const matches = useMemo(
    () =>
      transcript
        .map((cue, index) => ({ cue, index }))
        .filter(({ cue }) =>
          cue.text
            .toLocaleLowerCase("it")
            .includes(query.toLocaleLowerCase("it"))
        ),
    [transcript, query]
  );
  useEffect(() => {
    const list = listRef.current;
    if (!follow || query || activeCueIndex < 0 || !list) return;
    const el = list.querySelector<HTMLElement>(
      `[data-cue="${activeCueIndex}"]`
    );
    if (!el) return;
    // Scroll only the transcript, never the surrounding lesson page.
    const delta =
      el.getBoundingClientRect().top - list.getBoundingClientRect().top;
    if (delta < 0 || delta + el.offsetHeight > list.clientHeight) {
      list.scrollTo({
        top: list.scrollTop + delta - list.clientHeight / 3,
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "instant"
          : "smooth",
      });
    }
  }, [activeCueIndex, follow, query]);

  async function copyAll() {
    try {
      await navigator.clipboard.writeText(transcriptToPlainText(transcript));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      /* clipboard unavailable */
    }
  }

  if (!transcript.length) {
    if (emptySlot) return <div className="min-h-[12rem]">{emptySlot}</div>;
    return (
      <div className="app-empty">
        <Captions size={28} className="mx-auto text-zinc-500" />
        <h2>Le parole, a portata di mano.</h2>
        <p>
          {generating
            ? "Sto preparando la trascrizione di questa lezione."
            : "Genera la trascrizione per cercare un concetto e tornare al punto esatto del video."}
        </p>
        {!generating && onGenerate && (
          <button
            onClick={onGenerate}
            className="mt-5 rounded-full bg-white px-5 py-3 text-xs font-semibold text-black"
          >
            Genera trascrizione
          </button>
        )}
      </div>
    );
  }
  return (
    <section className="transcript-panel" aria-label="Trascrizione della lezione">
      <div className="transcript-toolbar">
        <label>
          <Search size={16} />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Cerca nella trascrizione"
            placeholder="Trova una parola o un concetto"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Cancella ricerca"
            >
              <X size={15} />
            </button>
          )}
        </label>
        <button
          type="button"
          className="transcript-copy"
          aria-label="Copia tutta la trascrizione"
          onClick={() => void copyAll()}
        >
          {copied ? <Check size={16} /> : <Copy size={16} />}
          <span>{copied ? "Copiato" : "Copia tutto"}</span>
        </button>
        <button
          type="button"
          className="transcript-follow"
          aria-label="Segui il video"
          aria-pressed={follow}
          onClick={() => {
            setQuery("");
            setFollow((v) => !v);
          }}
        >
          <Crosshair size={16} />
          <span>Segui il video</span>
        </button>
      </div>
      <div className="transcript-caption">
        <span>
          {query
            ? `${matches.length} passaggi trovati`
            : "Tocca un passaggio per ascoltarlo"}
        </span>
        <span>{fmt(currentSeconds)}</span>
      </div>
      <div
        ref={listRef}
        className="transcript-lines"
        onWheel={() => setFollow(false)}
        onTouchMove={() => setFollow(false)}
      >
        {matches.map(({ cue, index }) => (
          <button
            key={`${cue.start}-${index}`}
            type="button"
            data-cue={index}
            data-active={index === activeCueIndex}
            aria-current={index === activeCueIndex ? "true" : undefined}
            className="transcript-line"
            onClick={() => onSeek(cue.start)}
          >
            <time>{fmt(cue.start)}</time>
            <span>{cue.text}</span>
          </button>
        ))}
        {!matches.length && (
          <div className="app-empty">
            <p>Nessun passaggio contiene “{query}”.</p>
          </div>
        )}
      </div>
    </section>
  );
}
