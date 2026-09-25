"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Pause, Play, RotateCcw, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { fmt } from "./shared";

export function CaptionOverlay({
  text,
  raised,
  className,
}: {
  text: string | null;
  /** Lift above visible controls */
  raised: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "pointer-events-none absolute inset-x-0 z-[5] flex justify-center px-6 transition-[bottom] duration-200",
        raised ? "bottom-[5.25rem]" : "bottom-[4.75rem]",
        className
      )}
    >
      <AnimatePresence mode="wait">
        {text && (
          <motion.p
            key={text}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.12 }}
            className="max-w-2xl rounded-xl bg-black/60 px-4 py-2 text-center text-[13.5px] font-medium leading-snug text-white [text-shadow:0_1px_2px_rgba(0,0,0,0.6)] backdrop-blur-md sm:text-[15px]"
          >
            {text}
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}

export function ResumeToast({
  seconds,
  onResume,
  onDismiss,
}: {
  seconds: number;
  onResume: () => void;
  onDismiss: () => void;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: -8, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -6, scale: 0.96 }}
      transition={{ type: "spring", stiffness: 420, damping: 32 }}
      className="absolute left-3 top-3 z-[8] flex items-center gap-1 rounded-full border border-white/10 bg-black/70 p-1 pl-1.5 shadow-[0_12px_40px_rgba(0,0,0,0.5)] backdrop-blur-xl sm:left-4 sm:top-4"
      onClick={(e) => e.stopPropagation()}
    >
      <button
        type="button"
        onClick={onResume}
        className="flex items-center gap-2 rounded-full bg-white px-3 py-1.5 text-[12px] font-semibold text-black transition hover:bg-zinc-100"
      >
        <RotateCcw className="h-3.5 w-3.5" />
        Riprendi da {fmt(seconds)}
      </button>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Ignora"
        className="flex h-7 w-7 items-center justify-center rounded-full text-white/60 transition hover:bg-white/10 hover:text-white"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </motion.div>
  );
}

export function CenterPlay({
  visible,
  icon = "play",
}: {
  visible: boolean;
  icon?: "play" | "pause";
}) {
  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 0, scale: 0.85 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 1.08 }}
          transition={{ type: "spring", stiffness: 420, damping: 30 }}
          className="pointer-events-none absolute inset-0 z-[4] flex items-center justify-center"
        >
          <span className="flex h-[4.25rem] w-[4.25rem] items-center justify-center rounded-full bg-white/95 text-black shadow-[0_16px_48px_rgba(0,0,0,0.5)] backdrop-blur">
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={icon}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.28 }}
                className="flex items-center justify-center"
              >
                {icon === "pause" ? (
                  <Pause className="h-7 w-7 fill-current" />
                ) : (
                  <Play className="h-7 w-7 fill-current pl-0.5" />
                )}
              </motion.span>
            </AnimatePresence>
          </span>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** Brief seek feedback (±10s) in the middle of the frame */
export function SeekFlash({
  delta,
  token,
}: {
  delta: number | null;
  token: number;
}) {
  return (
    <AnimatePresence>
      {delta !== null && (
        <motion.div
          key={token}
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className={cn(
            "pointer-events-none absolute top-1/2 z-[4] -translate-y-1/2 rounded-full bg-black/60 px-3.5 py-1.5 font-mono text-[12px] text-white backdrop-blur",
            delta < 0 ? "left-[14%]" : "right-[14%]"
          )}
        >
          {delta > 0 ? "+" : "−"}
          {Math.abs(delta)}s
        </motion.div>
      )}
    </AnimatePresence>
  );
}

const SHORTCUTS: [string, string][] = [
  ["Spazio / K", "Play / Pausa"],
  ["J / ←", "Indietro 10s"],
  ["L / →", "Avanti 10s"],
  [", / .", "Frame precedente / successivo"],
  ["< / >", "Velocità − / +"],
  ["0 – 9", "Salta al 0–90%"],
  ["C", "Sottotitoli"],
  ["M", "Muto"],
  ["F", "Schermo intero"],
  ["P", "Picture in Picture"],
  ["?", "Questa scheda"],
];

export function ShortcutsSheet({
  open,
  onClose,
  hidePip,
}: {
  open: boolean;
  onClose: () => void;
  hidePip?: boolean;
}) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="absolute inset-0 z-40 flex items-center justify-center bg-black/70 p-4 backdrop-blur-md"
          onClick={(e) => {
            e.stopPropagation();
            onClose();
          }}
          onPointerDown={(e) => e.stopPropagation()}
        >
          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 420, damping: 32 }}
            className="w-full max-w-sm rounded-2xl border border-white/10 bg-[#0d0d0d]/95 p-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <p className="text-[13px] font-semibold tracking-tight text-white">
                Scorciatoie
              </p>
              <button
                type="button"
                onClick={onClose}
                aria-label="Chiudi"
                className="rounded-full p-1.5 text-white/50 hover:bg-white/10 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <ul className="grid grid-cols-1 gap-y-1.5 sm:grid-cols-2 sm:gap-x-4">
              {SHORTCUTS.filter(([k]) => !(hidePip && k === "P")).map(
                ([key, desc]) => (
                  <li
                    key={key}
                    className="flex items-center justify-between gap-3 text-[12px]"
                  >
                    <span className="text-white/60">{desc}</span>
                    <kbd className="shrink-0 rounded-md bg-white/10 px-1.5 py-0.5 font-mono text-[10.5px] text-white">
                      {key}
                    </kbd>
                  </li>
                )
              )}
            </ul>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
