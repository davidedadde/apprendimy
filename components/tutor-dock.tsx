"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Expand, GraduationCap, Minus, X } from "lucide-react";
import {
  TutorComposer,
  TutorError,
  TutorMessages,
  TutorSuggestions,
  useTutorChat,
} from "@/components/tutor-chat";
import {
  useTutorPageContext,
  type OpenTutorDetail,
} from "@/components/use-tutor-page-context";
import { cn } from "@/lib/utils";

export const TUTOR_HANDOFF_KEY = "apprendimy:tutor-handoff";

const EASE = [0.22, 1, 0.36, 1] as const;
const EXPAND_MS = 340;
const REVEAL_MS = 180;
const NAVIGATE_AT_MS = 70;
const RADIUS = 26;

type Phase = "idle" | "expand" | "reveal";

function clipFromRect(
  r: { top: number; left: number; width: number; height: number },
  vw: number,
  vh: number,
  radius: number
) {
  return `inset(${r.top}px ${Math.max(0, vw - r.left - r.width)}px ${Math.max(0, vh - r.top - r.height)}px ${r.left}px round ${radius}px)`;
}

export function TutorDock() {
  const pathname = usePathname();
  const reducedMotion = useReducedMotion();
  const router = useRouter();
  const onTutorPage = pathname.startsWith("/tutor");
  const [open, setOpen] = useState(false);
  const [phase, setPhase] = useState<Phase>("idle");
  const [clip, setClip] = useState<string | null>(null);
  const [overrideIds, setOverrideIds] = useState<{
    enrollmentId?: string | null;
    lessonId?: string | null;
  }>({});
  const panelRef = useRef<HTMLDivElement>(null);
  const timers = useRef<number[]>([]);
  const pageCtx = useTutorPageContext(overrideIds);
  const chat = useTutorChat({
    enrollmentId: pageCtx.enrollmentId,
    lessonId: pageCtx.lessonId,
    surface: pageCtx.surface,
    contextLabel: pageCtx.label,
    pathname: pageCtx.pathname,
    tab: pageCtx.tab,
    suggestions: pageCtx.suggestions,
  });
  const expanding = phase !== "idle";

  const setInput = chat.setInput;
  useEffect(() => {
    const openDock = (ev: Event) => {
      if (onTutorPage) return;
      const detail = (ev as CustomEvent<OpenTutorDetail>).detail || {};
      if (detail.enrollmentId || detail.lessonId) {
        setOverrideIds({
          enrollmentId: detail.enrollmentId,
          lessonId: detail.lessonId,
        });
      }
      if (typeof detail.input === "string" && detail.input) {
        setInput(detail.input);
      }
      setOpen(true);
    };
    window.addEventListener("apprendimy:open-tutor", openDock);
    return () => window.removeEventListener("apprendimy:open-tutor", openDock);
  }, [onTutorPage, setInput]);

  // When navigating between study/watch pages, drop overrides so path wins
  useEffect(() => {
    setOverrideIds({});
  }, [pathname]);

  useEffect(() => {
    if (open) {
      const qs = new URLSearchParams();
      if (pageCtx.enrollmentId) qs.set("enrollment", pageCtx.enrollmentId);
      if (pageCtx.lessonId) qs.set("lesson", pageCtx.lessonId);
      const href = qs.toString() ? `/tutor?${qs}` : "/tutor";
      router.prefetch(href);
    }
  }, [open, router, pageCtx.enrollmentId, pageCtx.lessonId]);

  useEffect(() => {
    if (onTutorPage && !expanding) setOpen(false);
  }, [onTutorPage, expanding]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && open && !expanding) setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, expanding]);

  useEffect(() => {
    const pending = timers.current;
    return () => {
      pending.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  function later(ms: number, fn: () => void) {
    const id = window.setTimeout(fn, ms);
    timers.current.push(id);
    return id;
  }

  function expandToPage() {
    if (expanding || chat.loading) return;
    const el = panelRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    setClip(clipFromRect(r, vw, vh, RADIUS));

    const qs = new URLSearchParams();
    if (pageCtx.enrollmentId) qs.set("enrollment", pageCtx.enrollmentId);
    if (pageCtx.lessonId) qs.set("lesson", pageCtx.lessonId);
    const href = qs.toString() ? `/tutor?${qs}` : "/tutor";

    try {
      sessionStorage.setItem(
        TUTOR_HANDOFF_KEY,
        JSON.stringify({
          threadId: chat.threadId,
          input: chat.input,
          enrollmentId: pageCtx.enrollmentId,
          lessonId: pageCtx.lessonId,
          pathname: pageCtx.pathname,
          tab: pageCtx.tab,
        })
      );
    } catch {
      /* ignore */
    }

    if (reducedMotion) {
      setOpen(false);
      setClip(null);
      router.push(href);
      return;
    }
    setPhase("expand");
    later(NAVIGATE_AT_MS, () => router.push(href));
    later(EXPAND_MS, () => setPhase("reveal"));
    later(EXPAND_MS + REVEAL_MS + 20, () => {
      setOpen(false);
      setPhase("idle");
      setClip(null);
    });
  }

  if (onTutorPage && !expanding) return null;

  return (
    <>
      <AnimatePresence>
        {clip && (
          <motion.div
            key="morph"
            data-tutor-morph=""
            initial={{
              clipPath: clip,
              opacity: 1,
            }}
            animate={{
              clipPath: "inset(0px 0px 0px 0px round 0px)",
              opacity: phase === "reveal" ? 0 : 1,
            }}
            exit={{ opacity: 0 }}
            transition={{
              clipPath: { duration: EXPAND_MS / 1000, ease: EASE },
              opacity: { duration: REVEAL_MS / 1000, ease: "easeOut" },
            }}
            className="pointer-events-auto fixed inset-0 z-[70] overflow-hidden bg-[#0A0A0A]"
          >
            {/* Dock snapshot: inverse-scales so text stays sharp, then dissolves. */}
            <motion.div
              initial={{ opacity: 1 }}
              animate={{ opacity: 0 }}
              transition={{ duration: 0.1, ease: "easeOut" }}
              className="pointer-events-none absolute inset-0"
            />

            {/* Accent bridge — pops as the card opens, dissolves with the reveal. */}
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <motion.div
                initial={{ opacity: 0, scale: 0.62 }}
                animate={
                  phase === "reveal"
                    ? { opacity: 0, scale: 1.08 }
                    : { opacity: 1, scale: 1 }
                }
                transition={
                  phase === "reveal"
                    ? { duration: 0.16, ease: "easeIn" }
                    : { duration: 0.28, ease: EASE, delay: 0.04 }
                }
                className="relative"
              >
                <div className="absolute -inset-8 rounded-full bg-accent/20 blur-2xl" />
                <div className="relative flex h-12 w-12 items-center justify-center rounded-2xl bg-accent text-black shadow-[0_0_36px_rgba(200,240,106,0.32)]">
                  <GraduationCap className="h-5 w-5" strokeWidth={2.1} />
                </div>
              </motion.div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="pointer-events-none fixed bottom-[calc(4.25rem+env(safe-area-inset-bottom))] right-4 z-50 md:bottom-7 md:right-6">
        <AnimatePresence>
          {open && (
            <motion.div
              key="panel"
              ref={panelRef}
              role="dialog"
              aria-label="Tutor di Apprendimy"
              initial={{ opacity: 0, y: 14, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={
                expanding
                  ? { opacity: 0, transition: { duration: 0.06 } }
                  : { opacity: 0, y: 10, scale: 0.96 }
              }
              transition={{ type: "spring", stiffness: 420, damping: 34 }}
              style={{ originX: 1, originY: 1 }}
              className={cn(
                "pointer-events-auto mb-3 ml-auto flex h-[min(540px,calc(100dvh-12rem))] w-[min(372px,calc(100vw-2rem))] flex-col overflow-hidden rounded-[1.65rem] border border-white/10 bg-[#11140f]/98 shadow-[0_28px_90px_rgba(0,0,0,0.7)] backdrop-blur-2xl",
                expanding && "invisible"
              )}
            >
              <div className="relative flex items-center gap-2.5 overflow-hidden border-b border-white/[0.06] px-3.5 py-3">
                <div className="pointer-events-none absolute -left-8 -top-10 h-24 w-24 rounded-full bg-accent/20 blur-2xl" />
                <span className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-accent text-black shadow-[0_0_20px_rgba(200,240,106,0.3)]">
                  <GraduationCap className="h-4 w-4" strokeWidth={2.25} />
                </span>
                <div className="relative min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="text-[13px] font-bold tracking-tight text-white">
                      Tutor
                    </p>
                    <span className="h-1.5 w-1.5 rounded-full bg-accent" />
                  </div>
                  <p className="truncate text-[11px] text-zinc-500">
                    {pageCtx.label || "Sempre a portata · ogni pagina"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={expandToPage}
                  disabled={chat.loading}
                  className="app-icon-button relative disabled:opacity-30"
                  title="Apri a schermo intero"
                  aria-label="Espandi"
                >
                  <Expand className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="app-icon-button relative disabled:opacity-30"
                  aria-label="Chiudi"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="min-h-0 flex-1 overflow-y-auto">
                {chat.isEmpty ? (
                  <div className="px-1 pt-2">
                    <div className="px-3.5 pb-2 pt-3">
                      <p className="text-[15px] font-semibold tracking-tight text-white">
                        {pageCtx.lessonTitle
                          ? "Su questa lezione"
                          : pageCtx.courseTitle
                            ? "Su questo corso"
                            : pageCtx.surface === "settings_storage"
                              ? "Sul tuo storage"
                              : pageCtx.surface.startsWith("settings")
                                ? "Nelle impostazioni"
                                : "Come posso aiutarti?"}
                      </p>
                      <p className="mt-1 text-[12px] text-zinc-500">
                        {pageCtx.label
                          ? "Vedo dove sei. Chiedi pure — ti guido passo-passo."
                          : "Scegli un avvio o scrivi sotto."}
                      </p>
                    </div>
                    <TutorSuggestions
                      items={chat.suggestions}
                      onPick={chat.setInput}
                      compact
                    />
                  </div>
                ) : (
                  <TutorMessages
                    messages={chat.messages}
                    loading={chat.loading}
                    compact
                  />
                )}
              </div>

              <TutorError error={chat.error} onRetry={chat.canRetry ? chat.retry : undefined} />
              <TutorComposer
                input={chat.input}
                setInput={chat.setInput}
                loading={chat.loading}
                uploading={chat.uploading}
                onSend={() => void chat.send()}
                compact
                contextLabel={pageCtx.label}
                courseTitle={pageCtx.courseTitle}
                lessonTitle={pageCtx.lessonTitle}
                attachments={chat.attachments}
                onAddFiles={chat.addFiles}
                onRemoveAttachment={chat.removeAttachment}
              />
            </motion.div>
          )}
        </AnimatePresence>

        <motion.button
          type="button"
          layout
          onClick={() => setOpen((v) => !v)}
          animate={{
            opacity: expanding ? 0 : 1,
            scale: expanding ? 0.92 : 1,
          }}
          transition={{ duration: 0.12 }}
          className={cn(
            "pointer-events-auto group ml-auto flex h-12 items-center gap-2.5 rounded-full border border-white/10 bg-white pl-1.5 pr-4 text-black shadow-[0_12px_40px_rgba(0,0,0,0.45)] transition hover:scale-[1.02] active:scale-[0.98]",
            open && "bg-zinc-100",
            expanding && "pointer-events-none"
          )}
          aria-expanded={open}
          aria-label={open ? "Chiudi tutor" : "Apri tutor"}
        >
          <span
            className={cn(
              "flex h-9 w-9 items-center justify-center rounded-full transition",
              open ? "bg-black text-white" : "bg-accent text-black"
            )}
          >
            {open ? (
              <X className="h-4 w-4" />
            ) : (
              <GraduationCap className="h-4 w-4" strokeWidth={2.25} />
            )}
          </span>
          <span className="text-[13px] font-semibold tracking-tight">
            {open ? "Chiudi" : "Tutor"}
          </span>
        </motion.button>
      </div>
    </>
  );
}
