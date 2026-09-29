"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowUp,
  GraduationCap,
  Loader2,
  Plus,
} from "lucide-react";
import { DialogSurface } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Step =
  | "pick"
  | "topic"
  | "level"
  | "language"
  | "hours"
  | "media"
  | "teacher"
  | "generating";

type Level = "principiante" | "intermedio" | "avanzato";
type Language = "it" | "en";
type Media = "video" | "testo" | "mix";

const AI_STEPS: Step[] = ["topic", "level", "language", "hours", "media", "teacher"];

const LEVELS: { id: Level; label: string; hint: string }[] = [
  { id: "principiante", label: "Principiante", hint: "Parto da zero o quasi" },
  { id: "intermedio", label: "Intermedio", hint: "Conosco le basi" },
  { id: "avanzato", label: "Avanzato", hint: "Voglio approfondire" },
];

const LANGUAGES: { id: Language; label: string; hint: string }[] = [
  {
    id: "it",
    label: "Italiano",
    hint: "Video e materiali in italiano",
  },
  {
    id: "en",
    label: "English",
    hint: "Video e materiali in inglese",
  },
];

const MEDIA: { id: Media; label: string; hint: string }[] = [
  { id: "video", label: "Soprattutto video", hint: "YouTube e lezioni" },
  { id: "testo", label: "Soprattutto testo", hint: "Docs e articoli" },
  { id: "mix", label: "Mix", hint: "Video + letture" },
];

const HOURS_MIN = 1;
const HOURS_MAX = 24;

export function PathWizard({
  open,
  onClose,
  variant = "modal",
  initialTopic = "",
  startAt = "pick",
}: {
  open: boolean;
  onClose?: () => void;
  variant?: "modal" | "page";
  initialTopic?: string;
  startAt?: Step;
}) {
  const router = useRouter();
  const [step, setStep] = useState<Step>(startAt);
  const [topic, setTopic] = useState(initialTopic);
  const [level, setLevel] = useState<Level | null>(null);
  const [language, setLanguage] = useState<Language | null>(null);
  const [hours, setHours] = useState<number | null>(null);
  const [media, setMedia] = useState<Media | null>(null);
  const [teacherPreference, setTeacherPreference] = useState("");
  const [customTitle, setCustomTitle] = useState("");
  const [visibility, setVisibility] = useState<"private" | "public">("private");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const topicRef = useRef<HTMLTextAreaElement>(null);
  const titleRef = useRef<HTMLInputElement>(null);
  const teacherRef = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<"ai" | "custom" | null>(
    startAt === "topic" ? "ai" : null
  );

  useEffect(() => {
    if (!open) return;
    setStep(startAt);
    setMode(startAt === "topic" ? "ai" : null);
    setTopic(initialTopic);
    setLevel(null);
    setLanguage(null);
    setHours(null);
    setMedia(null);
    setTeacherPreference("");
    setCustomTitle("");
    setVisibility("private");
    setBusy(false);
    setError(null);
  }, [open, initialTopic, startAt]);

  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(() => {
      if (step === "topic") topicRef.current?.focus();
      if (step === "teacher") teacherRef.current?.focus();
      if (step === "pick" && mode === "custom") titleRef.current?.focus();
    }, 100);
    return () => clearTimeout(timer);
  }, [step, open, mode]);

  const close = useCallback(() => {
    onClose?.();
  }, [onClose]);

  const generate = useCallback(async () => {
    if (!topic.trim() || !level || !language || !hours || !media) return;
    setStep("generating");
    setBusy(true);
    setError(null);
    try {
      const intakeRes = await fetch("/api/intake/structured", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topic: topic.trim(),
          level,
          language,
          hoursPerWeek: hours,
          media,
          teacherPreference: teacherPreference.trim() || undefined,
        }),
      });
      const intakeData = await intakeRes.json();
      if (!intakeRes.ok) {
        throw new Error(intakeData.error || "Intake fallito");
      }

      const planRes = await fetch("/api/plans/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId: intakeData.sessionId }),
      });
      const planData = await planRes.json();
      if (!planRes.ok) {
        throw new Error(planData.error || "Piani non generati");
      }

      close();
      router.push(`/plans/choose?session=${intakeData.sessionId}`);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Errore");
      setStep("teacher");
    } finally {
      setBusy(false);
    }
  }, [topic, level, language, hours, media, teacherPreference, close, router]);

  const startCustom = useCallback(async () => {
    const title = customTitle.trim();
    if (!title || busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/courses/custom", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, visibility }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Errore");
      close();
      router.push(`/study/${data.enrollmentId}`);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Errore");
    } finally {
      setBusy(false);
    }
  }, [customTitle, visibility, close, router, busy]);

  const title =
    step === "pick"
      ? mode === "custom" ? "Dai un nome alla tua idea." : "Come vuoi partire?"
      : step === "topic"
        ? "Cosa vuoi studiare?"
        : step === "level"
          ? "Che base hai?"
          : step === "language"
            ? "In che lingua?"
            : step === "hours"
              ? "Quanto tempo a settimana?"
              : step === "media"
                ? "Come preferisci studiare?"
                : step === "teacher"
                  ? "Hai preferenze sull’insegnante?"
                  : "Sto preparando i piani…";

  const subtitle =
    step === "pick"
      ? mode === "custom" ? "Per iniziare basta un titolo. Aggiungerai le lezioni quando vuoi." : "Due modi di iniziare. Lo stesso spazio per imparare."
      : step === "topic"
        ? "Una frase basta. Poi calibriamo livello e lingua."
        : step === "level"
          ? "Così calibriamo profondità e ritmo del percorso."
          : step === "language"
            ? "Scegli la lingua del corso."
            : step === "hours"
              ? "Digita quante ore a settimana (1–24)."
              : step === "media"
                ? "Video, testo, o un mix di entrambi."
                : step === "teacher"
                  ? "Nome e cognome, canale YouTube o lascia vuoto: scegliamo noi tra i migliori."
                  : "Cerco risorse gratuite nella lingua scelta.";

  const body = (
    <div
      className={cn(
        "w-full path-wizard",
        variant === "modal"
          ? ""
          : "mx-auto max-w-lg"
      )}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[10px] font-black uppercase tracking-[0.2em] text-accent">
            Nuovo percorso
          </p>
          <h2 className="mt-2 text-2xl font-black tracking-tight">{title}</h2>
          <p className="mt-2 text-sm text-zinc-500">{subtitle}</p>
        </div>

      </div>

      {/* Progress dots for AI steps */}
      {mode === "ai" && step !== "pick" && step !== "generating" && (
        <div className="mt-5 flex gap-1.5" role="progressbar" aria-label="Creazione percorso" aria-valuemin={1} aria-valuemax={AI_STEPS.length} aria-valuenow={AI_STEPS.indexOf(step) + 1}>
          {AI_STEPS.map((s, i) => {
              const current = AI_STEPS.indexOf(step);
              return (
                <span
                  key={s}
                  className={cn(
                    "h-1 flex-1 rounded-full transition",
                    i <= current ? "bg-accent" : "bg-white/10"
                  )}
                />
              );
            }
          )}
        </div>
      )}

      <AnimatePresence mode="wait">
        <motion.div
          key={step + (mode || "")}
          onAnimationComplete={() => {
            if (step === "topic") topicRef.current?.focus({ preventScroll: true });
            if (step === "teacher") teacherRef.current?.focus({ preventScroll: true });
            if (step === "pick" && mode === "custom") titleRef.current?.focus({ preventScroll: true });
          }}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.2 }}
          className="mt-6"
        >
          {step === "pick" && !mode && (
            <div className="wizard-methods">
              <button
                type="button"
                onClick={() => {
                  setMode("ai");
                  setStep("topic");
                }}
                className="rounded-[1.35rem] border border-white/10 bg-white/[0.03] p-5 text-left transition hover:border-white/20 hover:bg-white/[0.05]"
              >
                <p className="flex items-center gap-2 text-sm font-semibold text-white">
                  <GraduationCap className="h-4 w-4 text-accent" />
                  Con l’AI
                </p>
                <p className="mt-1.5 text-xs leading-relaxed text-zinc-500">
                  Raccontaci cosa ti interessa. Confronterai tre percorsi con risorse gratuite.
                </p>
              </button>
              <button
                type="button"
                onClick={() => setMode("custom")}
                className="rounded-[1.35rem] border border-white/10 bg-white/[0.03] p-5 text-left transition hover:border-white/20 hover:bg-white/[0.05]"
              >
                <p className="flex items-center gap-2 text-sm font-semibold text-white">
                  <Plus className="h-4 w-4 text-accent" />
                  Percorso personalizzato
                </p>
                <p className="mt-1.5 text-xs leading-relaxed text-zinc-500">
                  Raccogli video e materiali, scegli con chi condividerli.
                </p>
              </button>
            </div>
          )}

          {step === "pick" && mode === "custom" && (
            <div>
              <Back onClick={() => setMode(null)} />
              <label className="mt-3 block text-[10px] font-black uppercase tracking-[0.14em] text-zinc-500">
                Nome del corso
              </label>
              <input
                ref={titleRef}
                aria-label="Nome del corso"
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    void startCustom();
                  }
                }}
                placeholder="Es. Corso avanzato Javascript"
                maxLength={120}
                className="mt-2 flex h-12 w-full rounded-2xl border border-white/5 bg-white/[0.02] px-4 text-sm text-white outline-none placeholder:text-zinc-600 focus:border-white/20"
              />
              <p className="mt-5 text-[10px] font-black uppercase tracking-[0.14em] text-zinc-500">
                Visibilità
              </p>
              <div className="mt-2 flex gap-2">
                {(
                  [
                    ["private", "Privato"],
                    ["public", "Pubblico"],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={visibility === id}
                    onClick={() => setVisibility(id)}
                    className={
                      visibility === id
                        ? "rounded-full bg-white px-4 py-2 text-sm font-medium text-black"
                        : "rounded-full bg-white/5 px-4 py-2 text-sm text-zinc-400"
                    }
                  >
                    {label}
                  </button>
                ))}
              </div>
              <p className="mt-3 text-xs leading-relaxed text-zinc-400">{visibility === "private" ? "Solo tu e le persone che inviterai potranno accedere." : "Il percorso sarà visibile alla community in Esplora."}</p>
              {error && <p className="mt-3 text-sm text-red-300">{error}</p>}
              <div className="mt-6 flex justify-end">
                <Button
                  onClick={() => void startCustom()}
                  disabled={busy || !customTitle.trim()}
                >
                  {busy ? "Creo…" : "Crea percorso"}
                </Button>
              </div>
            </div>
          )}

          {step === "topic" && (
            <div>
              <Back
                onClick={() => {
                  if (variant === "page" && !onClose) {
                    setStep("pick");
                    setMode(null);
                  } else {
                    setStep("pick");
                    setMode(null);
                  }
                }}
              />
              <div className="mt-3 flex items-end gap-2 rounded-[1.5rem] border border-white/10 bg-white/[0.02] p-2 transition-colors focus-within:border-white/25">
                <textarea
                  ref={topicRef}
                  aria-label="Cosa vuoi imparare"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                      e.preventDefault();
                      if (topic.trim()) setStep("level");
                    }
                  }}
                  rows={3}
                  placeholder="Es. Voglio un corso di JavaScript per il lavoro"
                  className="min-h-[88px] flex-1 resize-none bg-transparent px-3 py-2 text-sm text-white outline-none placeholder:text-zinc-600"
                />
                <Button
                  aria-label="Continua con il livello"
                  size="icon"
                  onClick={() => topic.trim() && setStep("level")}
                  disabled={!topic.trim()}
                  className="shrink-0"
                >
                  <ArrowUp className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}

          {step === "level" && (
            <ChoiceGrid
              onBack={() => setStep("topic")}
              options={LEVELS}
              value={level}
              onPick={(id) => {
                setLevel(id);
                setStep("language");
              }}
            />
          )}

          {step === "language" && (
            <LanguageMenu
              onBack={() => setStep("level")}
              value={language}
              onPick={(id) => {
                setLanguage(id);
                setStep("hours");
              }}
            />
          )}

          {step === "hours" && (
            <HoursPinPad
              onBack={() => setStep("language")}
              value={hours}
              onConfirm={(n) => {
                setHours(n);
                setStep("media");
              }}
            />
          )}

          {step === "media" && (
            <div>
              <ChoiceGrid
                onBack={() => setStep("hours")}
                options={MEDIA}
                value={media}
                onPick={(id) => {
                  setMedia(id);
                  setStep("teacher");
                }}
              />
            </div>
          )}

          {step === "teacher" && (
            <div>
              <Back onClick={() => setStep("media")} />
              <label className="mt-3 block text-[10px] font-black uppercase tracking-[0.14em] text-zinc-500">
                Insegnante o canale (opzionale)
              </label>
              <input
                ref={teacherRef}
                aria-label="Preferenza insegnante o canale YouTube"
                value={teacherPreference}
                onChange={(e) => setTeacherPreference(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    void generate();
                  }
                }}
                placeholder="Es. Mario Rossi, freeCodeCamp, Traversy Media…"
                maxLength={120}
                className="mt-2 flex h-12 w-full rounded-2xl border border-white/5 bg-white/[0.02] px-4 text-sm text-white outline-none placeholder:text-zinc-600 focus:border-white/20"
              />
              <p className="mt-3 text-xs leading-relaxed text-zinc-500">
                Se lo conosci, lo cerchiamo per primo. Altrimenti saltiamo e
                proponiamo i canali più adatti all’argomento.
              </p>
              {error && <p className="mt-3 text-sm text-red-300">{error}</p>}
              <div className="wizard-recap">
                <span>{topic}</span>
                <small>
                  {LEVELS.find((l) => l.id === level)?.label} ·{" "}
                  {LANGUAGES.find((l) => l.id === language)?.label} · {hours} ore
                  a settimana
                  {MEDIA.find((m) => m.id === media)
                    ? ` · ${MEDIA.find((m) => m.id === media)?.label}`
                    : ""}
                  {teacherPreference.trim()
                    ? ` · Preferenza: ${teacherPreference.trim()}`
                    : ""}
                </small>
              </div>
              <div className="mt-5 flex flex-wrap justify-end gap-2">
                <Button
                  variant="ghost"
                  disabled={busy}
                  onClick={() => {
                    setTeacherPreference("");
                    void generate();
                  }}
                >
                  Salta
                </Button>
                <Button disabled={busy} onClick={() => void generate()}>
                  Genera i piani
                </Button>
              </div>
            </div>
          )}

          {step === "generating" && (
            <div className="flex flex-col items-center justify-center py-10 text-center">
              <Loader2 className="h-8 w-8 animate-spin text-accent" />
              <p className="mt-4 text-sm font-medium text-white">
                Cerco risorse in{" "}
                {language === "en" ? "inglese" : "italiano"}…
              </p>
              <p className="mt-1.5 max-w-xs text-xs text-zinc-500">
                Preparo tre proposte da confrontare. Può richiedere qualche minuto.
              </p>
            </div>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );

  if (variant === "page") {
    if (!open) return null;
    return <div className="py-6 sm:py-10">{body}</div>;
  }

  return <DialogSurface open={open} onClose={close} title={title} hideHeader busy={busy} className="wizard-dialog">{body}</DialogSurface>;

}

function Back({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex min-h-10 items-center gap-1 text-xs text-zinc-500 transition hover:text-white"
    >
      <ArrowLeft className="h-3 w-3" />
      Indietro
    </button>
  );
}

function LanguageMenu({
  value,
  onPick,
  onBack,
}: {
  value: Language | null;
  onPick: (id: Language) => void;
  onBack: () => void;
}) {
  return (
    <div>
      <Back onClick={onBack} />
      <label className="mt-3 block text-[10px] font-black uppercase tracking-[0.14em] text-zinc-500">
        Lingua dei contenuti
      </label>
      <div className="wizard-lang-menu mt-3" role="listbox" aria-label="Lingua del corso">
        {LANGUAGES.map((o) => {
          const active = value === o.id;
          return (
            <button
              key={o.id}
              type="button"
              role="option"
              aria-selected={active}
              onClick={() => onPick(o.id)}
              className={cn("wizard-lang-option", active && "is-active")}
            >
              <span className="wizard-lang-flag" aria-hidden="true">
                {o.id === "it" ? "IT" : "EN"}
              </span>
              <span className="min-w-0 flex-1 text-left">
                <span className="block text-sm font-semibold text-white">
                  {o.label}
                </span>
                <span className="mt-0.5 block text-xs text-zinc-500">
                  {o.hint}
                </span>
              </span>
              <span
                className={cn(
                  "wizard-lang-check",
                  active ? "opacity-100" : "opacity-0"
                )}
                aria-hidden="true"
              >
                ✓
              </span>
            </button>
          );
        })}
      </div>
      <p className="mt-3 text-[11px] leading-relaxed text-zinc-600">
        Una sola lingua: video e materiali seguiranno questa scelta.
      </p>
    </div>
  );
}

function HoursPinPad({
  value,
  onConfirm,
  onBack,
}: {
  value: number | null;
  onConfirm: (n: number) => void;
  onBack: () => void;
}) {
  const [digits, setDigits] = useState(
    value && value >= HOURS_MIN && value <= HOURS_MAX ? String(value) : ""
  );

  useEffect(() => {
    if (value && value >= HOURS_MIN && value <= HOURS_MAX) {
      setDigits(String(value));
    }
  }, [value]);

  const parsed = digits === "" ? null : Number(digits);
  const valid =
    parsed != null &&
    Number.isInteger(parsed) &&
    parsed >= HOURS_MIN &&
    parsed <= HOURS_MAX;

  function press(d: string) {
    setDigits((prev) => {
      const next = (prev + d).replace(/^0+(?=\d)/, "");
      if (next.length > 2) return prev;
      const n = Number(next);
      if (n > HOURS_MAX) return prev;
      return next;
    });
  }

  function backspace() {
    setDigits((prev) => prev.slice(0, -1));
  }

  function clear() {
    setDigits("");
  }

  function submit() {
    if (!valid || parsed == null) return;
    onConfirm(parsed);
  }

  const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "clear", "0", "ok"] as const;

  return (
    <div>
      <Back onClick={onBack} />
      <div className="wizard-pin mt-4">
        <div className="wizard-pin-screen" aria-live="polite">
          <span className="wizard-pin-label">Ore / settimana</span>
          <div className="wizard-pin-digits">
            <span className={cn("wizard-pin-cell", !digits[0] && "is-empty")}>
              {digits[0] || ""}
            </span>
            <span className={cn("wizard-pin-cell", !digits[1] && "is-empty")}>
              {digits[1] || ""}
            </span>
          </div>
          <span className="wizard-pin-hint">
            {valid
              ? parsed === 1
                ? "1 ora a settimana"
                : `${parsed} ore a settimana`
              : digits
                ? `Inserisci un valore tra ${HOURS_MIN} e ${HOURS_MAX}`
                : `Da ${HOURS_MIN} a ${HOURS_MAX}`}
          </span>
        </div>

        <div className="wizard-pin-pad" role="group" aria-label="Tastierino ore">
          {keys.map((k) => {
            if (k === "clear") {
              return (
                <button
                  key={k}
                  type="button"
                  aria-label="Cancella"
                  className="wizard-pin-key is-muted"
                  onClick={clear}
                >
                  C
                </button>
              );
            }
            if (k === "ok") {
              return (
                <button
                  key={k}
                  type="button"
                  aria-label="Conferma ore"
                  className="wizard-pin-key is-ok"
                  disabled={!valid}
                  onClick={submit}
                >
                  OK
                </button>
              );
            }
            return (
              <button
                key={k}
                type="button"
                className="wizard-pin-key"
                onClick={() => press(k)}
              >
                {k}
              </button>
            );
          })}
        </div>

        <div className="wizard-pin-actions">
          <button
            type="button"
            aria-label="Cancella ultima cifra"
            className="wizard-pin-backspace"
            onClick={backspace}
            disabled={!digits}
          >
            ⌫
          </button>
        </div>
      </div>
    </div>
  );
}

function ChoiceGrid<T extends string | number>({
  options,
  value,
  onPick,
  onBack,
}: {
  options: { id: T; label: string; hint: string }[];
  value: T | null;
  onPick: (id: T) => void;
  onBack: () => void;
}) {
  return (
    <div>
      <Back onClick={onBack} />
      <div className="mt-3 grid gap-2">
        {options.map((o) => {
          const active = value === o.id;
          return (
            <button
              key={String(o.id)}
              type="button"
              aria-pressed={active}
              onClick={() => onPick(o.id)}
              className={cn(
                "rounded-2xl border px-4 py-3.5 text-left transition",
                active
                  ? "border-accent/40 bg-accent/10"
                  : "border-white/10 bg-white/[0.02] hover:border-white/18 hover:bg-white/[0.04]"
              )}
            >
              <p className="text-sm font-semibold text-white">{o.label}</p>
              <p className="mt-0.5 text-xs text-zinc-500">{o.hint}</p>
            </button>
          );
        })}
      </div>
    </div>
  );
}
