"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { youtubeThumb } from "@/lib/lesson-thumb";
import {
  contrastInk,
  courseThumbPalette,
  normalizeCourseColor,
} from "@/lib/course-colors";

/** In-memory cache so scrolling the syllabus doesn't re-seek every card. */
const frameCache = new Map<string, string>();

function titleSizeClass(title: string) {
  const n = title.trim().length;
  if (n > 48) return "text-[1.05rem] leading-[1.2] sm:text-[1.1rem]";
  if (n > 28) return "text-[1.2rem] leading-[1.2] sm:text-[1.3rem]";
  if (n > 16) return "text-[1.35rem] leading-[1.15] sm:text-[1.5rem]";
  return "text-[1.5rem] leading-[1.1] sm:text-[1.7rem]";
}

function seekVideo(video: HTMLVideoElement, time: number) {
  return new Promise<void>((resolve, reject) => {
    if (Math.abs(video.currentTime - time) < 0.04) {
      resolve();
      return;
    }
    const onSeeked = () => {
      cleanup();
      resolve();
    };
    const onError = () => {
      cleanup();
      reject(new Error("seek failed"));
    };
    const cleanup = () => {
      video.removeEventListener("seeked", onSeeked);
      video.removeEventListener("error", onError);
    };
    video.addEventListener("seeked", onSeeked);
    video.addEventListener("error", onError);
    try {
      video.currentTime = Math.max(0.05, time);
    } catch {
      cleanup();
      reject(new Error("seek throw"));
    }
  });
}

/** Prefer mid-luminance, high-variance frames (skip black intros / white flashes). */
function scoreFrame(video: HTMLVideoElement): number {
  const w = 48;
  const h = 27;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return 0;
  try {
    ctx.drawImage(video, 0, 0, w, h);
    const { data } = ctx.getImageData(0, 0, w, h);
    let sum = 0;
    let sumSq = 0;
    const n = w * h;
    for (let i = 0; i < data.length; i += 4) {
      const y =
        0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
      sum += y;
      sumSq += y * y;
    }
    const mean = sum / n;
    const variance = sumSq / n - mean * mean;
    const mid = 1 - Math.abs(mean - 128) / 128;
    return variance * 0.65 + mid * 80;
  } catch {
    return 0;
  }
}

async function pickSmartTime(video: HTMLVideoElement): Promise<number> {
  const d = video.duration;
  if (!Number.isFinite(d) || d <= 0.5) return 0.1;
  const ratios = d < 20 ? [0.2, 0.45, 0.7] : [0.12, 0.28, 0.45, 0.62];
  let bestT = Math.min(d * 0.25, d - 0.1);
  let bestScore = -1;
  for (const r of ratios) {
    const t = Math.min(Math.max(d * r, 0.05), d - 0.08);
    try {
      await seekVideo(video, t);
      const s = scoreFrame(video);
      if (s > bestScore) {
        bestScore = s;
        bestT = t;
      }
    } catch {
      /* try next */
    }
  }
  return bestT;
}

function waitForVideoData(video: HTMLVideoElement, ms = 12000) {
  return new Promise<void>((resolve, reject) => {
    if (video.readyState >= 2) {
      resolve();
      return;
    }
    const t = window.setTimeout(() => reject(new Error("timeout")), ms);
    const ok = () => {
      window.clearTimeout(t);
      resolve();
    };
    const bad = () => {
      window.clearTimeout(t);
      reject(new Error("load error"));
    };
    video.addEventListener("loadeddata", ok, { once: true });
    video.addEventListener("error", bad, { once: true });
  });
}

async function captureFrameDataUrl(src: string): Promise<string | null> {
  const cached = frameCache.get(src);
  if (cached) return cached;

  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.preload = "auto";
  video.crossOrigin = "anonymous";
  video.src = src;

  try {
    await waitForVideoData(video);
    const t = await pickSmartTime(video);
    await seekVideo(video, t);

    const canvas = document.createElement("canvas");
    const maxW = 640;
    const vw = video.videoWidth || 640;
    const vh = video.videoHeight || 360;
    const scale = Math.min(1, maxW / vw);
    canvas.width = Math.round(vw * scale);
    canvas.height = Math.round(vh * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    // Throws if tainted
    const url = canvas.toDataURL("image/jpeg", 0.78);
    frameCache.set(src, url);
    return url;
  } catch {
    return null;
  } finally {
    video.removeAttribute("src");
    video.load();
  }
}

type SmartLessonThumbProps = {
  title: string;
  youtubeId?: string | null;
  sourceUrl?: string | null;
  coverUrl?: string | null;
  accentColor: string;
  index?: number;
  className?: string;
};

/**
 * Apple-style lesson thumb: smart video frame (or YT poster), deep blur,
 * large centered title. Falls back to a soft palette wash.
 */
export function SmartLessonThumb({
  title,
  youtubeId,
  sourceUrl,
  coverUrl,
  accentColor,
  index = 0,
  className,
}: SmartLessonThumbProps) {
  const accent = normalizeCourseColor(accentColor);
  const [bg, mid, accentSoft] = courseThumbPalette(accent, title);
  const customCover = coverUrl?.trim() || null;
  const ytPoster = !customCover && youtubeId ? youtubeThumb(youtubeId) : null;

  const [frame, setFrame] = useState<string | null>(() =>
    !customCover && sourceUrl && !ytPoster
      ? frameCache.get(sourceUrl) || null
      : null
  );
  const [liveMode, setLiveMode] = useState(false);
  const [liveReady, setLiveReady] = useState(false);
  const [ready, setReady] = useState(
    Boolean(
      customCover ||
        ytPoster ||
        (sourceUrl && frameCache.has(sourceUrl))
    )
  );
  const videoBgRef = useRef<HTMLVideoElement>(null);

  // Resolve frame: custom cover, YT poster, canvas capture, or live <video> blur
  useEffect(() => {
    if (customCover) {
      setReady(true);
      setLiveMode(false);
      setFrame(null);
      return;
    }
    if (ytPoster) {
      setReady(true);
      return;
    }
    if (!sourceUrl) {
      setReady(true);
      return;
    }
    if (frameCache.has(sourceUrl)) {
      setFrame(frameCache.get(sourceUrl)!);
      setReady(true);
      return;
    }

    let cancelled = false;
    void (async () => {
      const dataUrl = await captureFrameDataUrl(sourceUrl);
      if (cancelled) return;
      if (dataUrl) {
        setFrame(dataUrl);
        setReady(true);
        return;
      }
      setLiveMode(true);
    })();

    return () => {
      cancelled = true;
    };
  }, [sourceUrl, ytPoster, customCover]);

  // Seek live video backdrop after mount
  useEffect(() => {
    if (!liveMode || !sourceUrl) return;
    const v = videoBgRef.current;
    if (!v) return;
    let cancelled = false;

    void (async () => {
      try {
        await waitForVideoData(v);
        const t = await pickSmartTime(v);
        await seekVideo(v, t);
        if (!cancelled) {
          setLiveReady(true);
          setReady(true);
        }
      } catch {
        if (!cancelled) setReady(true);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [liveMode, sourceUrl]);

  const mediaSrc = customCover || ytPoster || frame;
  const showMedia = Boolean(mediaSrc);
  const showLive = liveMode && !mediaSrc && liveReady;

  return (
    <div className={cn("absolute inset-0 overflow-hidden", className)}>
      <div
        className="absolute inset-0 transition-opacity duration-500"
        style={{
          background: `linear-gradient(145deg, ${bg} 0%, ${mid} 48%, ${bg} 100%)`,
          opacity: showMedia || showLive ? 0.3 : 1,
        }}
      />
      <div
        className="absolute -right-8 -top-10 h-40 w-40 rounded-full opacity-40 blur-3xl"
        style={{ background: accentSoft }}
      />

      {mediaSrc && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={mediaSrc}
          alt=""
          className={cn(
            "absolute inset-0 h-full w-full scale-[1.38] object-cover blur-[28px] brightness-[0.76] saturate-[1.28] contrast-[1.04] transition-opacity duration-700",
            ready ? "opacity-100" : "opacity-0"
          )}
          draggable={false}
        />
      )}

      {liveMode && !mediaSrc && sourceUrl && (
        <video
          ref={videoBgRef}
          src={sourceUrl}
          muted
          playsInline
          preload="metadata"
          className={cn(
            "absolute inset-0 h-full w-full scale-[1.38] object-cover blur-[28px] brightness-[0.76] saturate-[1.28] transition-opacity duration-700",
            liveReady ? "opacity-100" : "opacity-0"
          )}
        />
      )}

      <div className="absolute inset-0 bg-black/30" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_28%,rgba(0,0,0,0.5)_100%)]" />
      <div className="absolute inset-0 bg-gradient-to-b from-black/25 via-transparent to-black/55" />

      <div className="absolute inset-0 z-[1] flex items-center justify-center px-5 py-8">
        <p
          className={cn(
            "max-w-[16ch] text-center font-semibold tracking-[-0.035em] text-white",
            titleSizeClass(title)
          )}
          style={{
            textShadow:
              "0 1px 1px rgba(0,0,0,0.25), 0 12px 40px rgba(0,0,0,0.55)",
          }}
        >
          {title}
        </p>
      </div>

      <span className="absolute bottom-2.5 left-3 z-[1] font-mono text-[9px] tabular-nums tracking-[0.16em] text-white/35">
        {String(index + 1).padStart(2, "0")}
      </span>
    </div>
  );
}

/** Non-video / file thumbs — same typographic language, palette wash. */
export function PaletteLessonThumb({
  title,
  accentColor,
  index = 0,
  badge,
}: {
  title: string;
  accentColor: string;
  index?: number;
  badge?: string;
}) {
  const accent = normalizeCourseColor(accentColor);
  const [bg, mid, accentSoft] = courseThumbPalette(accent, title);
  const ink = contrastInk(accentSoft);

  return (
    <div
      className="absolute inset-0 overflow-hidden"
      style={{
        background: `linear-gradient(155deg, ${bg} 0%, ${mid} 45%, ${bg} 100%)`,
      }}
    >
      <div
        className="absolute -right-10 -top-12 h-44 w-44 rounded-full opacity-45 blur-3xl"
        style={{ background: accentSoft }}
      />
      <div
        className="absolute -bottom-16 -left-10 h-40 w-40 rounded-full opacity-30 blur-3xl"
        style={{ background: accentSoft }}
      />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(255,255,255,0.06),transparent_55%)]" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_40%,rgba(0,0,0,0.35)_100%)]" />

      {badge && (
        <span
          className="absolute left-3 top-3 rounded-md px-1.5 py-0.5 font-mono text-[9px] font-bold tracking-wider"
          style={{ background: accentSoft, color: ink }}
        >
          {badge}
        </span>
      )}

      <div className="absolute inset-0 z-[1] flex items-center justify-center px-5 py-8">
        <p
          className={cn(
            "max-w-[16ch] text-center font-semibold tracking-[-0.035em] text-white",
            titleSizeClass(title)
          )}
          style={{
            textShadow:
              "0 1px 1px rgba(0,0,0,0.25), 0 12px 40px rgba(0,0,0,0.5)",
          }}
        >
          {title}
        </p>
      </div>

      <span className="absolute bottom-2.5 left-3 z-[1] font-mono text-[9px] tabular-nums tracking-[0.16em] text-white/35">
        {String(index + 1).padStart(2, "0")}
      </span>
    </div>
  );
}
