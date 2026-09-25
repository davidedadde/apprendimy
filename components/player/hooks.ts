"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from "react";
import type { TranscriptCue } from "@/lib/types";
import type {
  CaptionTrackLite,
  CaptionsState,
  TranslationLite,
} from "./settings-menu";
import { RATES, readPref, writePref } from "./shared";

/* ------------------------------------------------------------------ */
/* Captions                                                            */
/* ------------------------------------------------------------------ */

export function useCaptions({
  lessonId,
  transcript,
  youtube,
}: {
  lessonId?: string;
  transcript: TranscriptCue[];
  youtube: boolean;
}) {
  const [enabled, setEnabledRaw] = useState(true);
  useEffect(() => { setEnabledRaw(readPref("apprendimy:cc", true)); }, []);
  const setEnabled = useCallback((v: boolean) => {
    setEnabledRaw(v);
    writePref("apprendimy:cc", v);
  }, []);

  const [tracks, setTracks] = useState<CaptionTrackLite[]>([]);
  const [translationLanguages, setTranslationLanguages] = useState<
    TranslationLite[]
  >([]);
  const [selectedLang, setSelectedLang] = useState<string | null>(null);
  const [translateTo, setTranslateTo] = useState<string | null>(null);
  const [fetched, setFetched] = useState<TranscriptCue[] | null>(null);
  const [loading, setLoading] = useState(false);
  const catalogLoaded = useRef(false);

  const loadCatalog = useCallback(async () => {
    if (!lessonId || catalogLoaded.current) return;
    catalogLoaded.current = true;
    setLoading(true);
    try {
      const res = await fetch(`/api/lessons/${lessonId}/captions`);
      const data = await res.json();
      if (res.ok) {
        setTracks(data.tracks || []);
        setTranslationLanguages(data.translationLanguages || []);
      }
    } catch {
      /* ignore */
    } finally {
      setLoading(false);
    }
  }, [lessonId]);

  // Fetch cues when a specific language / translation is chosen
  useEffect(() => {
    if (!lessonId) return;
    if (!selectedLang && !translateTo) {
      setFetched(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    const qs = new URLSearchParams();
    if (selectedLang) qs.set("lang", selectedLang);
    if (translateTo) qs.set("tlang", translateTo);
    fetch(`/api/lessons/${lessonId}/captions?${qs}`)
      .then((r) => r.json())
      .then((d) => {
        if (cancelled) return;
        if (Array.isArray(d.cues) && d.cues.length) setFetched(d.cues);
      })
      .catch(() => null)
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [lessonId, selectedLang, translateTo]);

  const cues = fetched ?? transcript;
  const available = cues.length > 0 || tracks.length > 0;

  const state: CaptionsState = useMemo(
    () => ({
      enabled,
      onToggle: setEnabled,
      available,
      loading,
      sourceLabel: translateTo
        ? "Tradotti con AI"
        : youtube
          ? "Da YouTube"
          : "Dalla trascrizione",
      tracks,
      translationLanguages,
      selectedLang,
      onSelectLang: (code) => setSelectedLang(code),
      translateTo,
      onTranslateTo: (code) => setTranslateTo(code),
    }),
    [
      enabled,
      setEnabled,
      available,
      loading,
      youtube,
      tracks,
      translationLanguages,
      selectedLang,
      translateTo,
    ]
  );

  return { cues, enabled, setEnabled, state, loadCatalog };
}

/* ------------------------------------------------------------------ */
/* UI visibility, menus, rate, seek flash                              */
/* ------------------------------------------------------------------ */

export function usePlayerUi(isPlayingRef: RefObject<boolean>) {
  const [showUi, setShowUi] = useState(true);
  const [pinned, setPinned] = useState(false); // hovering timeline / menus open
  const hideTimer = useRef<number | null>(null);

  const bumpUi = useCallback(() => {
    setShowUi(true);
    if (hideTimer.current) window.clearTimeout(hideTimer.current);
    hideTimer.current = window.setTimeout(() => {
      if (isPlayingRef.current) setShowUi(false);
    }, 2600);
  }, [isPlayingRef]);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);

  useEffect(() => {
    setPinned(settingsOpen || shortcutsOpen);
  }, [settingsOpen, shortcutsOpen]);

  const [hoverTimeline, setHoverTimeline] = useState(false);
  const uiVisible = showUi || pinned || hoverTimeline;

  const [rate, setRateRaw] = useState(1);
  useEffect(() => {
    const saved = readPref("apprendimy:rate", 1);
    if (RATES.includes(saved as (typeof RATES)[number])) setRateRaw(saved);
  }, []);
  const setRate = useCallback((r: number) => {
    setRateRaw(r);
    writePref("apprendimy:rate", r);
  }, []);
  const stepRate = useCallback(
    (dir: 1 | -1) => {
      const idx = RATES.indexOf(rate as (typeof RATES)[number]);
      const next = RATES[Math.min(RATES.length - 1, Math.max(0, idx + dir))];
      setRate(next);
      return next;
    },
    [rate, setRate]
  );

  const [flash, setFlash] = useState<{ delta: number | null; token: number }>({
    delta: null,
    token: 0,
  });
  const flashTimer = useRef<number | null>(null);
  const flashSeek = useCallback((delta: number) => {
    setFlash((f) => ({ delta, token: f.token + 1 }));
    if (flashTimer.current) window.clearTimeout(flashTimer.current);
    flashTimer.current = window.setTimeout(
      () => setFlash((f) => ({ ...f, delta: null })),
      550
    );
  }, []);

  return {
    uiVisible,
    showUi,
    bumpUi,
    setHoverTimeline,
    settingsOpen,
    setSettingsOpen,
    shortcutsOpen,
    setShortcutsOpen,
    rate,
    setRate,
    stepRate,
    flash,
    flashSeek,
  };
}

/* ------------------------------------------------------------------ */
/* Keyboard                                                            */
/* ------------------------------------------------------------------ */

export type PlayerKeyActions = {
  toggle: () => void;
  seekBy: (delta: number) => void;
  seekRatio: (ratio: number) => void;
  stepFrame?: (dir: 1 | -1) => void;
  rate: (dir: 1 | -1) => void;
  captions: () => void;
  mute: () => void;
  fullscreen: () => void;
  pip?: () => void;
  shortcuts: () => void;
  escape: () => void;
};

export function usePlayerKeys(actions: PlayerKeyActions) {
  const ref = useRef(actions);
  ref.current = actions;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      const tag = el?.tagName;
      if (
        tag === "INPUT" ||
        tag === "TEXTAREA" ||
        tag === "SELECT" ||
        el?.isContentEditable
      )
        return;
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
      if (el?.closest("button, a, [role=slider], [role=dialog], [role=menu]")) return;

      const a = ref.current;
      const k = e.key;

      if (k === " " || k === "k" || k === "K") {
        e.preventDefault();
        a.toggle();
      } else if (k === "ArrowLeft" || k === "j" || k === "J") {
        e.preventDefault();
        a.seekBy(-10);
      } else if (k === "ArrowRight" || k === "l" || k === "L") {
        e.preventDefault();
        a.seekBy(10);
      } else if (k === "," && a.stepFrame) {
        e.preventDefault();
        a.stepFrame(-1);
      } else if (k === "." && a.stepFrame) {
        e.preventDefault();
        a.stepFrame(1);
      } else if (k === "<") {
        e.preventDefault();
        a.rate(-1);
      } else if (k === ">") {
        e.preventDefault();
        a.rate(1);
      } else if (/^[0-9]$/.test(k)) {
        e.preventDefault();
        a.seekRatio(Number(k) / 10);
      } else if (k === "c" || k === "C") {
        e.preventDefault();
        a.captions();
      } else if (k === "m" || k === "M") {
        e.preventDefault();
        a.mute();
      } else if (k === "f" || k === "F") {
        e.preventDefault();
        a.fullscreen();
      } else if ((k === "p" || k === "P") && a.pip) {
        e.preventDefault();
        a.pip();
      } else if (k === "?") {
        e.preventDefault();
        a.shortcuts();
      } else if (k === "Escape") {
        a.escape();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
}

/* ------------------------------------------------------------------ */
/* Fullscreen helper                                                   */
/* ------------------------------------------------------------------ */

export function useFullscreen(ref: RefObject<HTMLElement | null>) {
  const [isFs, setIsFs] = useState(false);
  useEffect(() => {
    const onChange = () =>
      setIsFs(Boolean(document.fullscreenElement === ref.current));
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, [ref]);
  const toggle = useCallback(() => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void ref.current?.requestFullscreen?.();
  }, [ref]);
  return { isFs, toggle };
}
