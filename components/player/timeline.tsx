"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { TranscriptCue } from "@/lib/types";
import { cn } from "@/lib/utils";
import { cueAt, fmt } from "./shared";

export type TimelinePreview =
  | { kind: "image"; srcFor: (seconds: number, ratio: number) => string }
  | { kind: "video"; src: string }
  | null;

export function Timeline({
  current,
  duration,
  buffered = 0,
  cues = [],
  preview = null,
  onSeek,
  onScrubbingChange,
  onHoverChange,
}: {
  current: number;
  duration: number;
  buffered?: number;
  cues?: TranscriptCue[];
  preview?: TimelinePreview;
  onSeek: (seconds: number) => void;
  onScrubbingChange?: (scrubbing: boolean) => void;
  onHoverChange?: (hovering: boolean) => void;
}) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [hoverRatio, setHoverRatio] = useState<number | null>(null);
  const [scrubRatio, setScrubRatio] = useState<number | null>(null);
  const scrubbing = scrubRatio !== null;

  const ratioFromEvent = useCallback((clientX: number) => {
    const el = trackRef.current;
    if (!el) return 0;
    const r = el.getBoundingClientRect();
    return Math.min(1, Math.max(0, (clientX - r.left) / r.width));
  }, []);

  const shownRatio =
    scrubRatio ?? (duration > 0 ? Math.min(1, current / duration) : 0);
  const tipRatio = scrubRatio ?? hoverRatio;
  const tipSeconds = tipRatio !== null ? tipRatio * duration : 0;
  const tipCue = useMemo(
    () => (tipRatio !== null ? cueAt(cues, tipSeconds) : null),
    [cues, tipRatio, tipSeconds]
  );

  // Pointer handling — pointer capture keeps drag alive outside the bar
  const onPointerDown = (e: React.PointerEvent) => {
    if (!duration) return;
    e.preventDefault();
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const r = ratioFromEvent(e.clientX);
    setScrubRatio(r);
    onScrubbingChange?.(true);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const r = ratioFromEvent(e.clientX);
    if (scrubbing) setScrubRatio(r);
    setHoverRatio(r);
  };
  const onPointerUp = (e: React.PointerEvent) => {
    if (!scrubbing) return;
    e.stopPropagation();
    const r = ratioFromEvent(e.clientX);
    setScrubRatio(null);
    onScrubbingChange?.(false);
    onSeek(r * duration);
  };

  useEffect(() => {
    onHoverChange?.(hoverRatio !== null || scrubbing);
  }, [hoverRatio, scrubbing, onHoverChange]);

  // Tooltip clamp inside the track
  const [tipW, setTipW] = useState(0);
  const tipRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (tipRef.current) setTipW(tipRef.current.offsetWidth);
  }, [tipRatio, tipCue, preview]);

  const trackW = trackRef.current?.offsetWidth ?? 0;
  const tipLeft =
    tipRatio !== null && trackW
      ? Math.min(
          Math.max(tipRatio * trackW - tipW / 2, 0),
          Math.max(trackW - tipW, 0)
        )
      : 0;

  const bufferedRatio = duration > 0 ? Math.min(1, buffered / duration) : 0;

  return (
    <div
      ref={trackRef}
      className="player-timeline group/tl relative -my-2 h-8 cursor-pointer select-none touch-none"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={() => { setScrubRatio(null); setHoverRatio(null); onScrubbingChange?.(false); }}
      onPointerLeave={() => setHoverRatio(null)}
      onClick={(e) => e.stopPropagation()}
      tabIndex={duration > 0 ? 0 : -1}
      onKeyDown={e => {
        if (!duration) return;
        let target: number;
        if (e.key === "ArrowRight" || e.key === "ArrowUp") target = current + 5;
        else if (e.key === "ArrowLeft" || e.key === "ArrowDown") target = current - 5;
        else if (e.key === "Home") target = 0;
        else if (e.key === "End") target = duration;
        else return;
        e.preventDefault(); e.stopPropagation(); onSeek(Math.max(0, Math.min(duration, target)));
      }}
      role="slider"
      aria-valuetext={`${fmt(current)} di ${fmt(duration)}`}
      aria-label="Posizione"
      aria-valuemin={0}
      aria-valuemax={Math.round(duration)}
      aria-valuenow={Math.round(current)}
    >
      {/* Tooltip */}
      {tipRatio !== null && duration > 0 && (
        <div
          ref={tipRef}
          className="pointer-events-none absolute bottom-[calc(100%+6px)] z-20 flex flex-col items-center"
          style={{ left: tipLeft }}
        >
          {preview && (
            <div className="overflow-hidden rounded-xl border border-white/15 bg-black shadow-[0_12px_40px_rgba(0,0,0,0.6)]">
              <PreviewFrame
                preview={preview}
                seconds={tipSeconds}
                ratio={tipRatio}
              />
            </div>
          )}
          <div
            className={cn(
              "mt-1.5 flex max-w-[16rem] flex-col items-center gap-0.5 rounded-lg bg-black/80 px-2.5 py-1.5 backdrop-blur-md",
              !preview && "rounded-full px-2.5 py-1"
            )}
          >
            <span className="font-mono text-[11px] tabular-nums text-white">
              {fmt(tipSeconds)}
            </span>
            {tipCue && (
              <span className="line-clamp-2 text-center text-[11px] leading-snug text-white/70">
                {tipCue.text}
              </span>
            )}
          </div>
        </div>
      )}

      {/* Bar */}
      <div className="absolute inset-x-0 top-1/2 -translate-y-1/2">
        <div
          className={cn(
            "relative w-full overflow-hidden rounded-full bg-white/20 transition-[height] duration-150",
            hoverRatio !== null || scrubbing ? "h-[5px]" : "h-[3px]"
          )}
        >
          {/* buffered */}
          {bufferedRatio > 0 && (
            <div
              className="absolute inset-y-0 left-0 bg-white/25"
              style={{ width: `${bufferedRatio * 100}%` }}
            />
          )}
          {/* hover ghost */}
          {hoverRatio !== null && !scrubbing && (
            <div
              className="absolute inset-y-0 left-0 bg-white/30"
              style={{ width: `${hoverRatio * 100}%` }}
            />
          )}
          {/* played */}
          <div
            className={cn(
              "absolute inset-y-0 left-0 rounded-full bg-white",
              !scrubbing && "transition-[width] duration-100"
            )}
            style={{ width: `${shownRatio * 100}%` }}
          />
        </div>

        {/* Knob */}
        <div
          className={cn(
            "absolute top-1/2 h-3.5 w-3.5 -translate-y-1/2 rounded-full bg-white shadow-[0_2px_8px_rgba(0,0,0,0.5)] transition-[opacity,transform] duration-150",
            hoverRatio !== null || scrubbing
              ? "scale-100 opacity-100"
              : "scale-50 opacity-0"
          )}
          style={{ left: `calc(${shownRatio * 100}% - 7px)` }}
        />
      </div>
    </div>
  );
}

function PreviewFrame({
  preview,
  seconds,
  ratio,
}: {
  preview: NonNullable<TimelinePreview>;
  seconds: number;
  ratio: number;
}) {
  if (preview.kind === "image") {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={preview.srcFor(seconds, ratio)}
        alt=""
        className="block h-[90px] w-[160px] object-cover"
        draggable={false}
      />
    );
  }
  return <VideoFrame src={preview.src} seconds={seconds} />;
}

/** Real frame preview for direct media: hidden <video> seeked → canvas. */
function VideoFrame({ src, seconds }: { src: string; seconds: number }) {
  const vRef = useRef<HTMLVideoElement | null>(null);
  const cRef = useRef<HTMLCanvasElement>(null);
  const pending = useRef<number | null>(null);
  const lastSeek = useRef(0);

  useEffect(() => {
    const v = document.createElement("video");
    v.src = src;
    v.muted = true;
    v.preload = "auto";
    v.playsInline = true;
    const draw = () => {
      const c = cRef.current;
      if (!c) return;
      const ctx = c.getContext("2d");
      if (!ctx) return;
      try {
        ctx.drawImage(v, 0, 0, c.width, c.height);
      } catch {
        /* tainted or not ready */
      }
      if (pending.current !== null) {
        const t = pending.current;
        pending.current = null;
        v.currentTime = t;
      }
    };
    v.addEventListener("seeked", draw);
    v.addEventListener("loadeddata", draw);
    vRef.current = v;
    return () => {
      v.removeEventListener("seeked", draw);
      v.removeEventListener("loadeddata", draw);
      v.removeAttribute("src");
      v.load();
      vRef.current = null;
    };
  }, [src]);

  useEffect(() => {
    const v = vRef.current;
    if (!v) return;
    const now = performance.now();
    if (v.seeking || now - lastSeek.current < 80) {
      pending.current = seconds;
      return;
    }
    lastSeek.current = now;
    v.currentTime = seconds;
  }, [seconds]);

  return (
    <canvas
      ref={cRef}
      width={160}
      height={90}
      className="block h-[90px] w-[160px] bg-black"
    />
  );
}
