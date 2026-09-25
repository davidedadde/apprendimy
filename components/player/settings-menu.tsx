"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Keyboard, Languages, Loader2, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { RATES } from "./shared";

export type CaptionTrackLite = {
  languageCode: string;
  name: string;
  kind: "asr" | "manual";
};
export type TranslationLite = { languageCode: string; name: string };

export type CaptionsState = {
  enabled: boolean;
  onToggle: (v: boolean) => void;
  /** Whether any cue source exists (transcript or tracks) */
  available: boolean;
  loading?: boolean;
  /** Label for the built-in source (e.g. "Trascrizione") */
  sourceLabel?: string;
  tracks?: CaptionTrackLite[];
  translationLanguages?: TranslationLite[];
  selectedLang?: string | null;
  onSelectLang?: (code: string | null) => void;
  translateTo?: string | null;
  onTranslateTo?: (code: string | null) => void;
};

export function SettingsMenu({
  open,
  onClose,
  rate,
  onRate,
  captions,
  onShowShortcuts,
  extra,
}: {
  open: boolean;
  onClose: () => void;
  rate: number;
  onRate: (r: number) => void;
  captions: CaptionsState;
  onShowShortcuts: () => void;
  extra?: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) onClose();
    };
    const t = window.setTimeout(
      () => window.addEventListener("pointerdown", onDown),
      0
    );
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("pointerdown", onDown);
    };
  }, [open, onClose]);

  const hasTracks = (captions.tracks?.length ?? 0) > 1;
  const hasTranslate = Boolean(captions.translationLanguages?.length);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          ref={ref}
          initial={{ opacity: 0, y: 8, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 6, scale: 0.97 }}
          transition={{ type: "spring", stiffness: 480, damping: 34 }}
          className="player-settings absolute bottom-[4.25rem] right-3 z-30 w-[16.5rem] origin-bottom-right overflow-hidden rounded-2xl border border-white/10 bg-[#0d0d0d]/92 shadow-[0_24px_70px_rgba(0,0,0,0.65)] backdrop-blur-2xl sm:right-4"
          role="dialog"
          aria-label="Impostazioni riproduzione"
          onKeyDown={e => { e.stopPropagation(); if (e.key === "Escape") onClose(); }}
          onClick={(e) => e.stopPropagation()}
          onPointerDown={(e) => e.stopPropagation()}
        >
          <header className="player-settings-heading"><span>Riproduzione</span><button aria-label="Chiudi impostazioni riproduzione" onClick={onClose}><X size={16} /></button></header>
          <div className="max-h-[min(60vh,26rem)] overflow-y-auto p-2">
            {/* Speed */}
            <Section title="Velocità">
              <div className="grid grid-cols-7 gap-0.5 rounded-xl bg-white/[0.04] p-0.5">
                {RATES.map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => onRate(r)}
                    aria-pressed={rate === r}
                    aria-label={`Velocità ${r}×`}
                    className={cn(
                      "h-9 rounded-[0.6rem] font-mono text-[10.5px] tabular-nums transition",
                      rate === r
                        ? "bg-white text-black"
                        : "text-white/60 hover:bg-white/[0.06] hover:text-white"
                    )}
                  >
                    {r === 1 ? "1×" : `${r}`}
                  </button>
                ))}
              </div>
            </Section>

            {/* Captions */}
            <Section
              title="Sottotitoli"
              right={
                captions.loading ? (
                  <Loader2 className="h-3 w-3 animate-spin text-white/50" />
                ) : null
              }
            >
              <Row
                label={
                  captions.available
                    ? captions.enabled
                      ? "Attivi"
                      : "Disattivati"
                    : "Non disponibili"
                }
                hint={
                  captions.available ? captions.sourceLabel || undefined : undefined
                }
                right={
                  <Switch
                    checked={captions.enabled}
                    disabled={!captions.available}
                    onChange={captions.onToggle}
                  />
                }
              />

              {hasTracks && captions.enabled && (
                <div className="mt-1 space-y-0.5">
                  {captions.tracks!.map((t) => {
                    const active =
                      (captions.selectedLang ?? captions.tracks![0].languageCode) ===
                      t.languageCode;
                    return (
                      <button
                        key={t.languageCode}
                        type="button"
                        onClick={() => captions.onSelectLang?.(t.languageCode)}
                        className={cn(
                          "flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-[12.5px] transition",
                          active
                            ? "bg-white/[0.08] text-white"
                            : "text-white/65 hover:bg-white/[0.05] hover:text-white"
                        )}
                      >
                        <span className="truncate">
                          {t.name}
                          {t.kind === "asr" && (
                            <span className="ml-1.5 text-[10px] uppercase tracking-wider text-white/35">
                              auto
                            </span>
                          )}
                        </span>
                        {active && <Check className="h-3.5 w-3.5 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              )}

              {hasTranslate && captions.enabled && (
                <div className="mt-2 flex items-center gap-2 rounded-lg bg-white/[0.04] px-2.5 py-1.5">
                  <Languages className="h-3.5 w-3.5 shrink-0 text-white/50" />
                  <select
                    value={captions.translateTo ?? ""}
                    onChange={(e) =>
                      captions.onTranslateTo?.(e.target.value || null)
                    }
                    className="min-w-0 flex-1 bg-transparent text-[12.5px] text-white outline-none [&>option]:bg-[#111]"
                  >
                    <option value="">Traduci con AI…</option>
                    {captions.translationLanguages!.map((l) => (
                      <option key={l.languageCode} value={l.languageCode}>
                        {l.name}
                      </option>
                    ))}
                  </select>
                  {captions.translateTo && (
                    <button
                      type="button"
                      onClick={() => captions.onTranslateTo?.(null)}
                      className="text-[11px] text-white/50 hover:text-white"
                    >
                      Off
                    </button>
                  )}
                </div>
              )}
            </Section>

            {extra}

            <button
              type="button"
              onClick={() => {
                onClose();
                onShowShortcuts();
              }}
              className="mt-1 flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-[12.5px] text-white/65 transition hover:bg-white/[0.05] hover:text-white"
            >
              <Keyboard className="h-3.5 w-3.5" />
              Scorciatoie da tastiera
              <span className="ml-auto rounded-md bg-white/10 px-1.5 font-mono text-[10px] text-white/60">
                ?
              </span>
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function Section({
  title,
  right,
  children,
}: {
  title: string;
  right?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="px-1.5 pb-2 pt-1.5">
      <div className="mb-1.5 flex items-center justify-between px-1">
        <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-white/40">
          {title}
        </p>
        {right}
      </div>
      {children}
    </div>
  );
}

export function Row({
  label,
  hint,
  right,
  onClick,
}: {
  label: string;
  hint?: string;
  right?: ReactNode;
  onClick?: () => void;
}) {
  const Tag = onClick ? "button" : "div";
  return (
    <Tag
      type={onClick ? "button" : undefined}
      onClick={onClick}
      className={cn(
        "flex w-full items-center justify-between gap-3 rounded-lg px-2.5 py-1.5 text-left",
        onClick && "transition hover:bg-white/[0.05]"
      )}
    >
      <span className="min-w-0">
        <span className="block truncate text-[12.5px] text-white">{label}</span>
        {hint && (
          <span className="block truncate text-[10.5px] text-white/40">
            {hint}
          </span>
        )}
      </span>
      {right}
    </Tag>
  );
}

export function Switch({
  checked,
  onChange,
  disabled,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative h-5 w-9 shrink-0 rounded-full transition disabled:opacity-30",
        checked ? "bg-accent" : "bg-white/15"
      )}
    >
      <span
        className={cn(
          "absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform",
          checked ? "translate-x-[1.125rem]" : "translate-x-0.5"
        )}
      />
    </button>
  );
}
