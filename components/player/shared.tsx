"use client";

import type { ReactNode } from "react";
import type { TranscriptCue } from "@/lib/types";
import { cn } from "@/lib/utils";

export const RATES = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2] as const;

export function fmt(s: number) {
  if (!Number.isFinite(s) || s < 0) s = 0;
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = Math.floor(s % 60);
  if (h > 0) {
    return `${h}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
  }
  return `${m}:${String(sec).padStart(2, "0")}`;
}

/** Cue active at time t (uses duration when present, else next cue start). */
export function cueAt(cues: TranscriptCue[], t: number): TranscriptCue | null {
  if (!cues.length) return null;
  // binary search last cue with start <= t
  let lo = 0;
  let hi = cues.length - 1;
  let idx = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (cues[mid].start <= t) {
      idx = mid;
      lo = mid + 1;
    } else hi = mid - 1;
  }
  if (idx < 0) return null;
  const c = cues[idx];
  const end =
    c.duration > 0
      ? c.start + c.duration + 0.25
      : cues[idx + 1]?.start ?? Number.POSITIVE_INFINITY;
  return t <= end ? c : null;
}

export function Ctrl({
  children,
  onClick,
  label,
  active,
  className,
}: {
  children: ReactNode;
  onClick: () => void;
  label: string;
  active?: boolean;
  className?: string;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={active}
      title={label}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      className={cn(
        "player-control flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-colors",
        active
          ? "bg-white/15 text-white"
          : "text-white/70 hover:bg-white/10 hover:text-white",
        className
      )}
    >
      {children}
    </button>
  );
}

export function readPref<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw == null ? fallback : (JSON.parse(raw) as T);
  } catch {
    return fallback;
  }
}

export function writePref(key: string, value: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* ignore */
  }
}
