"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowUp,
  Check,
  Copy,
  RotateCcw,
  BookOpen,
  FileText,
  GraduationCap,
  Loader2,
  Paperclip,
  HelpCircle,
  Lightbulb,
  Video,
  X,
} from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import ReactMarkdown from "react-markdown";
import { cn } from "@/lib/utils";

export type TutorMsg = { role: "user" | "assistant"; content: string };

export type TutorSuggestion = {
  label: string;
  hint: string;
  prompt: string;
  icon: "explain" | "quiz" | "video";
};


const SUGGESTIONS: TutorSuggestion[] = [
  {
    label: "Spiegami facile",
    hint: "Come a un principiante",
    prompt: "Spiegami come a un principiante",
    icon: "explain",
  },
  {
    label: "Verifica",
    hint: "3 domande rapide",
    prompt: "Fammi 3 domande di verifica",
    icon: "quiz",
  },
  {
    label: "Video gratis",
    hint: "Trova una lezione",
    prompt: "Trova un video gratis",
    icon: "video",
  },
];

function toPageSuggestions(prompts?: string[] | null): TutorSuggestion[] {
  if (!prompts?.length) return SUGGESTIONS;
  const icons: TutorSuggestion["icon"][] = ["explain", "quiz", "video"];
  return prompts.slice(0, 4).map((prompt, i) => ({
    label: prompt.length > 32 ? `${prompt.slice(0, 30)}…` : prompt,
    hint: "Da questa pagina",
    prompt,
    icon: icons[i % icons.length],
  }));
}

function SuggestionIcon({
  kind,
  className,
}: {
  kind: TutorSuggestion["icon"];
  className?: string;
}) {
  const cls = cn("h-4 w-4", className);
  if (kind === "quiz") return <HelpCircle className={cls} strokeWidth={1.75} />;
  if (kind === "video") return <Video className={cls} strokeWidth={1.75} />;
  return <Lightbulb className={cls} strokeWidth={1.75} />;
}


export type TutorAttachment = {
  id: string;
  fileName: string;
  mimeType: string;
  byteSize: number;
  chars?: number;
};

export function useTutorChat(opts?: {
  enrollmentId?: string | null;
  lessonId?: string | null;
  surface?: string | null;
  contextLabel?: string | null;
  pathname?: string | null;
  tab?: string | null;
  suggestions?: string[] | null;
  onThreadChange?: (threadId: string | null) => void;
}) {
  const [messages, setMessages] = useState<TutorMsg[]>([]);
  const [input, setInput] = useState("");
  const [threadId, setThreadId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [attachments, setAttachments] = useState<TutorAttachment[]>([]);
  const request = useRef<AbortController | null>(null);
  const failed = useRef<TutorMsg[] | null>(null);
  const failedAttachments = useRef<TutorAttachment[]>([]);
  useEffect(() => () => request.current?.abort(), []);

  // Keep latest opts for send without stale closures
  const optsRef = useRef(opts);
  optsRef.current = opts;

  function newChat() {
    request.current?.abort();
    request.current = null;
    setLoading(false);
    setUploading(false);
    setMessages([]);
    setThreadId(null);
    setInput("");
    setError(null);
    setAttachments([]);
    failed.current = null;
    failedAttachments.current = [];
    opts?.onThreadChange?.(null);
  }
  async function loadThread(id: string) {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setLoading(true);
    setError(null);
    failed.current = null;
    try {
      const res = await fetch(`/api/tutor/threads/${id}`, {
        signal: controller.signal,
      });
      const data = await res.json();
      if (!res.ok)
        throw new Error(
          data.error ||
            "Non riesco ad aprire questa conversazione. Riprova dalla cronologia."
        );
      if (controller.signal.aborted) return;
      setThreadId(id);
      setMessages(
        (data.messages || []).filter(
          (m: TutorMsg) => m.role === "user" || m.role === "assistant"
        )
      );
      opts?.onThreadChange?.(id);
    } catch (e) {
      if (!controller.signal.aborted)
        setError(
          e instanceof Error ? e.message : "Conversazione non disponibile."
        );
    } finally {
      if (request.current === controller) {
        request.current = null;
        setLoading(false);
      }
    }
  }
  async function requestReply(next: TutorMsg[]) {
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setLoading(true);
    setError(null);
    failed.current = null;
    try {
      const res = await fetch("/api/tutor", {
        method: "POST",
        signal: controller.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: next,
          threadId,
          enrollmentId: optsRef.current?.enrollmentId || null,
          lessonId: optsRef.current?.lessonId || null,
          surface: optsRef.current?.surface || null,
          pathname: optsRef.current?.pathname || null,
          tab: optsRef.current?.tab || null,
          attachmentIds: attachments.map((a) => a.id),
        }),
      });
      const raw = await res.text();
      let data: { reply?: string; error?: string; threadId?: string; model?: string; failedOver?: boolean } = {};
      try {
        data = raw ? JSON.parse(raw) : {};
      } catch {
        throw new Error(
          res.ok
            ? "Risposta del tutor non valida. Riprova."
            : `Errore tutor (${res.status}). Riprova tra poco.`
        );
      }
      if (!res.ok || typeof data.reply !== "string")
        throw new Error(
          data.error ||
            "Il tutor non è riuscito a rispondere. Riprova tra poco."
        );
      if (controller.signal.aborted) return;
      if (data.threadId) {
        setThreadId(data.threadId);
        opts?.onThreadChange?.(data.threadId);
      }
      setAttachments([]);
      failedAttachments.current = [];
      setMessages([...next, { role: "assistant", content: data.reply }]);
    } catch (e) {
      if (!controller.signal.aborted) {
        failed.current = next;
        failedAttachments.current = attachments;
        setError(
          e instanceof Error
            ? e.message
            : "Controlla la connessione e riprova."
        );
      }
    } finally {
      if (request.current === controller) {
        request.current = null;
        setLoading(false);
      }
    }
  }
  async function send(textOverride?: string) {
    const text = (textOverride ?? input).trim();
    if (request.current || uploading) return;
    if (!text && !attachments.length) return;
    setInput("");
    const content =
      text ||
      (attachments.length
        ? `Analizza ${attachments.length === 1 ? "questo file" : "questi file"} e aiutami.`
        : "");
    const next = [...messages, { role: "user" as const, content }];
    setMessages(next);
    await requestReply(next);
  }
  function retry() {
    if (failed.current) {
      if (failedAttachments.current.length) {
        setAttachments(failedAttachments.current);
      }
      void requestReply(failed.current);
    }
  }

  async function addFiles(fileList: FileList | File[]) {
    const incoming = Array.from(fileList);
    if (!incoming.length) return;
    setUploading(true);
    setError(null);
    try {
      let room = 5 - attachments.length;
      for (const file of incoming) {
        if (room <= 0) break;
        const form = new FormData();
        form.append("file", file);
        const res = await fetch("/api/tutor/attachments", {
          method: "POST",
          body: form,
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.error || `Upload fallito: ${file.name}`);
        }
        let added = false;
        setAttachments((prev) => {
          if (prev.some((a) => a.id === data.id) || prev.length >= 5) {
            return prev;
          }
          added = true;
          return [
            ...prev,
            {
              id: data.id,
              fileName: data.fileName || file.name,
              mimeType: data.mimeType || file.type,
              byteSize: data.byteSize || file.size,
              chars: data.chars,
            },
          ];
        });
        if (added) room -= 1;
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload non riuscito");
    } finally {
      setUploading(false);
    }
  }

  function removeAttachment(id: string) {
    setAttachments((prev) => prev.filter((a) => a.id !== id));
  }

  return {
    messages,
    input,
    setInput,
    loading,
    uploading,
    error,
    retry,
    canRetry: Boolean(failed.current),
    send,
    suggestions: toPageSuggestions(opts?.suggestions),
    isEmpty: messages.length === 0 && !loading,
    threadId,
    newChat,
    loadThread,
    attachments,
    addFiles,
    removeAttachment,
    contextLabel: opts?.contextLabel || null,
    enrollmentId: opts?.enrollmentId || null,
    lessonId: opts?.lessonId || null,
  };
}

export function TutorContextChip({
  label,
  courseTitle,
  lessonTitle,
  compact,
}: {
  label?: string | null;
  courseTitle?: string | null;
  lessonTitle?: string | null;
  compact?: boolean;
}) {
  const text =
    label ||
    [courseTitle, lessonTitle].filter(Boolean).join(" · ") ||
    null;
  if (!text) return null;
  return (
    <div
      className={
        compact
          ? "flex items-start gap-2 px-0.5 pb-1.5"
          : "mb-2 flex items-start gap-2 px-1"
      }
    >
      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-accent/15 text-accent">
        <BookOpen className="h-3 w-3" strokeWidth={2} />
      </span>
      <div className="min-w-0">
        <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-600">
          Contesto
        </p>
        <p className="truncate text-[12px] font-medium text-zinc-300">{text}</p>
        <p className="mt-0.5 text-[10px] text-zinc-600">
          Il tutor conosce già questa pagina e ti guida nel contesto.
        </p>
      </div>
    </div>
  );
}

export function TutorError({
  error,
  onRetry,
}: {
  error?: string | null;
  onRetry?: () => void;
}) {
  if (!error) return null;
  return (
    <div className="tutor-error" role="alert">
      <p>{error}</p>
      {onRetry && (
        <button onClick={onRetry}>
          <RotateCcw size={14} />
          Riprova
        </button>
      )}
    </div>
  );
}

function TypingDots() {
  return (
    <span className="inline-flex items-center gap-1 px-0.5">
      {[0, 1, 2].map((i) => (
        <motion.span
          key={i}
          className="h-1.5 w-1.5 rounded-full bg-accent"
          animate={{ opacity: [0.25, 1, 0.25], y: [0, -2, 0] }}
          transition={{
            duration: 0.9,
            repeat: Infinity,
            delay: i * 0.15,
            ease: "easeInOut",
          }}
        />
      ))}
    </span>
  );
}

function CopyReply({ text }: { text: string }) {
  const [state, setState] = useState<"idle" | "copied" | "error">("idle");
  useEffect(() => {
    if (state === "idle") return;
    const timer = setTimeout(() => setState("idle"), 2200);
    return () => clearTimeout(timer);
  }, [state]);
  return (
    <button
      className="tutor-copy"
      aria-label="Copia risposta"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setState("copied");
        } catch {
          setState("error");
        }
      }}
    >
      {state === "copied" ? <Check size={14} /> : <Copy size={14} />}
      <span aria-live="polite">
        {state === "copied"
          ? "Copiato"
          : state === "error"
            ? "Copia non disponibile"
            : "Copia"}
      </span>
    </button>
  );
}

export function TutorMessages({
  messages,
  loading,
  compact,
}: {
  messages: TutorMsg[];
  loading: boolean;
  compact?: boolean;
}) {
  const root = useRef<HTMLDivElement>(null);
  const follow = useRef(true);
  useEffect(() => {
    let scroller = root.current?.parentElement;
    while (
      scroller &&
      !/(auto|scroll)/.test(getComputedStyle(scroller).overflowY)
    )
      scroller = scroller.parentElement;
    if (!scroller) return;
    const el = scroller;
    const onScroll = () => {
      follow.current =
        el.scrollHeight - el.scrollTop - el.clientHeight < 100;
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    if (follow.current || messages.at(-1)?.role === "user")
      el.scrollTo({
        top: el.scrollHeight,
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)")
          .matches
          ? "instant"
          : "smooth",
      });
    return () => el.removeEventListener("scroll", onScroll);
  }, [messages, loading]);
  return (
    <div
      ref={root}
      className={cn("tutor-messages", compact && "tutor-messages-compact")}
      role="log"
      aria-label="Conversazione con il tutor"
      aria-live="polite"
      aria-relevant="additions"
    >
      <AnimatePresence initial={false}>
        {messages.map((m, i) => (
          <motion.article
            key={`${i}-${m.role}`}
            initial={{ opacity: 0, y: 7 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2 }}
            className={`tutor-message tutor-message-${m.role}`}
          >
            {m.role === "user" ? (
              <div className="tutor-user-bubble">{m.content}</div>
            ) : (
              <>
                <div className="tutor-answer-label">
                  <GraduationCap size={16} />
                  Apprendimy
                </div>
                <div className="tutor-markdown">
                  <ReactMarkdown
                    components={{
                      a: ({ children, ...props }) => (
                        <a {...props} target="_blank" rel="noopener noreferrer">
                          {children}
                        </a>
                      ),
                    }}
                  >
                    {m.content}
                  </ReactMarkdown>
                </div>
                <CopyReply text={m.content} />
              </>
            )}
          </motion.article>
        ))}
      </AnimatePresence>
      {loading && (
        <div className="tutor-thinking" role="status">
          <TypingDots />
          <span>Un momento, ci sto pensando…</span>
        </div>
      )}
    </div>
  );
}

export function TutorComposer({
  input,
  setInput,
  loading,
  uploading,
  onSend,
  compact,
  autoFocus,
  hideHint,
  contextLabel,
  courseTitle,
  lessonTitle,
  attachments,
  onAddFiles,
  onRemoveAttachment,
}: {
  input: string;
  setInput: (v: string) => void;
  loading: boolean;
  uploading?: boolean;
  onSend: () => void;
  compact?: boolean;
  autoFocus?: boolean;
  hideHint?: boolean;
  contextLabel?: string | null;
  courseTitle?: string | null;
  lessonTitle?: string | null;
  attachments?: TutorAttachment[];
  onAddFiles?: (files: FileList | File[]) => void;
  onRemoveAttachment?: (id: string) => void;
}) {
  const busy = loading || Boolean(uploading);
  const canSend =
    (Boolean(input.trim()) || Boolean(attachments?.length)) && !busy;
  const taRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const el = taRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, compact ? 96 : 140)}px`;
  }, [input, compact]);

  useEffect(() => {
    if (autoFocus) taRef.current?.focus();
  }, [autoFocus]);

  return (
    <form
      className={cn(
        "group relative tutor-composer",
        compact ? "border-t border-white/[0.06] p-2.5" : ""
      )}
      onSubmit={(e) => {
        e.preventDefault();
        if (canSend) onSend();
      }}
    >
      {!compact && (
        <div className="pointer-events-none absolute -inset-px rounded-[1.75rem] bg-gradient-to-b from-white/10 to-transparent opacity-60" />
      )}
      <TutorContextChip
        label={contextLabel}
        courseTitle={courseTitle}
        lessonTitle={lessonTitle}
        compact={compact}
      />
      {!!attachments?.length && (
        <div
          className={cn(
            "mb-2 flex flex-wrap gap-1.5",
            compact ? "px-0.5" : "px-1"
          )}
        >
          {attachments.map((a) => (
            <span
              key={a.id}
              className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] py-1 pl-2 pr-1 text-[11px] text-zinc-300"
            >
              <FileText className="h-3 w-3 shrink-0 text-accent" />
              <span className="truncate">{a.fileName}</span>
              {onRemoveAttachment && (
                <button
                  type="button"
                  aria-label={`Rimuovi ${a.fileName}`}
                  disabled={busy}
                  onClick={() => onRemoveAttachment(a.id)}
                  className="rounded-full p-0.5 text-zinc-500 transition hover:bg-white/10 hover:text-white disabled:opacity-40"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </span>
          ))}
        </div>
      )}
      <input
        ref={fileRef}
        type="file"
        className="hidden"
        multiple
        accept=".pdf,.txt,.md,.csv,.json,.tex,application/pdf,text/plain,text/markdown,text/csv,image/*"
        onChange={(e) => {
          if (e.target.files?.length && onAddFiles) onAddFiles(e.target.files);
          e.target.value = "";
        }}
      />
      <div
        className={cn(
          "relative flex items-end gap-2 transition",
          compact
            ? "rounded-[1.15rem] border border-white/[0.08] bg-white/[0.03] px-2 py-1.5 focus-within:border-white/18"
            : "rounded-[1.6rem] border border-white/10 bg-[#111]/90 px-2 py-2 shadow-[0_20px_60px_rgba(0,0,0,0.45)] backdrop-blur-xl focus-within:border-accent/35 focus-within:shadow-[0_20px_60px_rgba(0,0,0,0.45),0_0_0_1px_rgba(200,240,106,0.12)]"
        )}
      >
        {onAddFiles && (
          <button
            type="button"
            disabled={busy || (attachments?.length || 0) >= 5}
            aria-label="Allega file"
            title="Allega PDF, testo o immagine"
            onClick={() => fileRef.current?.click()}
            className={cn(
              "mb-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition",
              "bg-white/5 text-zinc-400 hover:bg-white/10 hover:text-white disabled:opacity-30"
            )}
          >
            {uploading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Paperclip className="h-4 w-4" strokeWidth={2} />
            )}
          </button>
        )}
        <textarea
          ref={taRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              if (canSend) onSend();
            }
          }}
          aria-label="Messaggio al tutor"
          rows={1}
          placeholder={
            attachments?.length
              ? "Aggiungi una domanda sul file…"
              : "Cosa vuoi capire meglio?"
          }
          className={cn(
            "max-h-36 min-w-0 flex-1 resize-none bg-transparent text-[16px] sm:text-[14px] leading-relaxed text-white placeholder:text-zinc-600 focus:outline-none",
            compact ? "min-h-9 px-2.5 py-2" : "min-h-11 px-3.5 py-2.5"
          )}
        />
        <button
          type="submit"
          disabled={!canSend}
          aria-label="Invia"
          className={cn(
            "mb-0.5 flex shrink-0 items-center justify-center rounded-full transition active:scale-95 disabled:opacity-30",
            "h-11 w-11",
            canSend ? "bg-white text-black" : "bg-white/10 text-zinc-400"
          )}
        >
          <ArrowUp className="h-4 w-4" strokeWidth={2.5} />
        </button>
      </div>
      {!compact && !hideHint && (
        <p className="mt-2 text-center text-[11px] text-zinc-600">
          Il tutor può sbagliare. Verifica le informazioni importanti.
        </p>
      )}
    </form>
  );
}

export function TutorSuggestions({
  items,
  onPick,
  compact,
  chips,
}: {
  items: TutorSuggestion[];
  onPick: (s: string) => void;
  compact?: boolean;
  chips?: boolean;
}) {
  if (chips) {
    return (
      <div className="flex flex-wrap justify-center gap-2">
        {items.map((s, i) => (
          <motion.button
            key={s.prompt}
            type="button"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.04 * i }}
            onClick={() => onPick(s.prompt)}
            className="inline-flex items-center gap-2 rounded-full border border-white/[0.08] bg-white/[0.03] px-3.5 py-2 text-[12.5px] font-medium text-zinc-300 transition hover:border-white/15 hover:bg-white/[0.06] hover:text-white"
          >
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-accent/15 text-accent">
              <SuggestionIcon kind={s.icon} className="h-3 w-3" />
            </span>
            {s.label}
          </motion.button>
        ))}
      </div>
    );
  }

  if (compact) {
    return (
      <div className="flex flex-col gap-1.5 px-3.5 pb-3">
        {items.map((s, i) => (
          <motion.button
            key={s.prompt}
            type="button"
            initial={{ opacity: 0, x: -6 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.05 * i }}
            onClick={() => onPick(s.prompt)}
            className="flex items-center gap-2.5 rounded-xl border border-white/[0.07] bg-white/[0.02] px-3 py-2 text-left transition hover:border-white/15 hover:bg-white/[0.04]"
          >
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-accent/15 text-accent">
              <SuggestionIcon kind={s.icon} className="h-3.5 w-3.5" />
            </span>
            <span className="min-w-0">
              <span className="block truncate text-[12px] font-semibold text-zinc-200">
                {s.label}
              </span>
              <span className="block truncate text-[10px] text-zinc-600">
                {s.hint}
              </span>
            </span>
          </motion.button>
        ))}
      </div>
    );
  }

  return (
    <div className="mx-auto grid w-full max-w-xl gap-2.5 sm:grid-cols-3">
      {items.map((s, i) => (
        <motion.button
          key={s.prompt}
          type="button"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{
            type: "spring",
            stiffness: 380,
            damping: 28,
            delay: 0.08 + i * 0.06,
          }}
          onClick={() => onPick(s.prompt)}
          className="group relative overflow-hidden rounded-2xl border border-white/[0.08] bg-white/[0.025] p-4 text-left transition hover:border-accent/30 hover:bg-white/[0.045]"
        >
          <div className="pointer-events-none absolute -right-6 -top-6 h-20 w-20 rounded-full bg-accent/10 opacity-0 blur-2xl transition group-hover:opacity-100" />
          <span className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-accent text-black">
            <SuggestionIcon kind={s.icon} />
          </span>
          <p className="relative mt-3 text-[14px] font-semibold tracking-tight text-white">
            {s.label}
          </p>
          <p className="relative mt-0.5 text-[12px] text-zinc-500">{s.hint}</p>
        </motion.button>
      ))}
    </div>
  );
}

export function TutorEmptyHero() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center px-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.94 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ type: "spring", stiffness: 340, damping: 28 }}
        className="relative mb-5"
      >
        <div className="absolute inset-0 rounded-full bg-accent/20 blur-2xl" />
        <div className="relative flex h-12 w-12 items-center justify-center rounded-2xl bg-accent text-black shadow-[0_0_36px_rgba(200,240,106,0.28)]">
          <GraduationCap className="h-5 w-5" strokeWidth={2} />
        </div>
      </motion.div>
      <motion.h2
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.04 }}
        className="text-center text-[1.65rem] font-semibold tracking-tight text-white sm:text-[1.85rem]"
      >
        La curiosità è un buon inizio.
      </motion.h2>
      <p className="mt-3 max-w-sm text-center text-sm leading-relaxed text-zinc-400">
        Un concetto da chiarire, una domanda da esplorare. Partiamo da quello
        che ti incuriosisce.
      </p>
    </div>
  );
}
