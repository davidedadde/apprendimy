"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import {
  Bold,
  Braces,
  ExternalLink,
  Highlighter,
  Italic,
  List,
  ListOrdered,
  Loader2,
  Pencil,
  Quote,
  Strikethrough,
  Type,
  Underline,
  X,
  Clock,
  Heading2,
  Heading3,
  Minus,
  Palette,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { fmt } from "@/components/player/shared";

const TEXT_COLORS = [
  { id: "default", label: "Default", value: "" },
  { id: "red", label: "Rosso", value: "#f87171" },
  { id: "amber", label: "Ambra", value: "#fbbf24" },
  { id: "lime", label: "Lime", value: "#a3e635" },
  { id: "sky", label: "Azzurro", value: "#38bdf8" },
  { id: "violet", label: "Viola", value: "#c084fc" },
  { id: "pink", label: "Rosa", value: "#f472b6" },
];

const HIGHLIGHTS = [
  { id: "none", label: "Nessuno", value: "" },
  { id: "y", label: "Giallo", value: "#fde04766" },
  { id: "g", label: "Verde", value: "#86efac55" },
  { id: "b", label: "Blu", value: "#7dd3fc55" },
  { id: "p", label: "Rosa", value: "#f9a8d455" },
];

const CODE_LANGS: { id: string; label: string }[] = [
  { id: "javascript", label: "JavaScript" },
  { id: "typescript", label: "TypeScript" },
  { id: "python", label: "Python" },
  { id: "java", label: "Java" },
  { id: "html", label: "HTML" },
  { id: "css", label: "CSS" },
  { id: "sql", label: "SQL" },
  { id: "bash", label: "Bash" },
  { id: "json", label: "JSON" },
  { id: "c", label: "C / C++" },
  { id: "go", label: "Go" },
  { id: "rust", label: "Rust" },
  { id: "php", label: "PHP" },
  { id: "plaintext", label: "Testo" },
];

function storageKey(lessonId: string) {
  return `apprendimy:lesson-notes:${lessonId}`;
}

function escapeHtml(s: string) {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function ToolBtn({
  label,
  active,
  onClick,
  children,
}: {
  label: string;
  active?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={cn(
        "flex h-8 w-8 items-center justify-center rounded-lg transition",
        active
          ? "bg-white/15 text-white"
          : "text-zinc-400 hover:bg-white/[0.08] hover:text-white"
      )}
    >
      {children}
    </button>
  );
}

export function StudyNotesEditor({
  lessonId,
  lessonTitle,
  currentSeconds,
  onClose,
}: {
  lessonId: string;
  lessonTitle: string;
  currentSeconds: number;
  onClose: () => void;
}) {
  const editorRef = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [openingDocs, setOpeningDocs] = useState(false);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">(
    "idle"
  );
  const [colorOpen, setColorOpen] = useState(false);
  const [markOpen, setMarkOpen] = useState(false);
  const [codeOpen, setCodeOpen] = useState(false);
  const saveTimer = useRef<number | null>(null);
  const serverTimer = useRef<number | null>(null);
  const hydrated = useRef(false);

  useEffect(() => {
    const el = editorRef.current;
    if (!el) return;
    hydrated.current = false;
    setReady(false);

    let localHtml = "";
    try {
      localHtml = localStorage.getItem(storageKey(lessonId)) || "";
    } catch {
      localHtml = "";
    }
    if (localHtml) el.innerHTML = localHtml;
    else el.innerHTML = `<h2>${escapeHtml(lessonTitle)}</h2><p><br></p>`;
    setReady(true);

    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch(`/api/notes/${lessonId}`);
        if (!res.ok || cancelled) return;
        const json = (await res.json()) as { html?: string | null };
        const serverHtml = typeof json.html === "string" ? json.html : null;
        if (cancelled || !el) return;

        if (serverHtml && serverHtml.trim()) {
          // Prefer server copy when present; keep local as cache
          if (el.innerHTML !== serverHtml) {
            el.innerHTML = serverHtml;
          }
          try {
            localStorage.setItem(storageKey(lessonId), serverHtml);
          } catch {
            /* quota */
          }
        } else if (localHtml.trim()) {
          // Migrate local-only notes to the cloud once
          await fetch(`/api/notes/${lessonId}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ html: localHtml }),
          });
        }
      } catch {
        /* offline — local cache still works */
      } finally {
        if (!cancelled) hydrated.current = true;
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [lessonId, lessonTitle]);

  const persistLocal = useCallback(() => {
    const el = editorRef.current;
    if (!el) return;
    try {
      localStorage.setItem(storageKey(lessonId), el.innerHTML);
    } catch {
      /* quota */
    }
  }, [lessonId]);

  const persistServer = useCallback(async () => {
    const el = editorRef.current;
    if (!el || !hydrated.current) return;
    const html = el.innerHTML;
    setSaveState("saving");
    try {
      const res = await fetch(`/api/notes/${lessonId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ html }),
      });
      if (!res.ok) throw new Error("save failed");
      setSaveState("saved");
    } catch {
      setSaveState("error");
    }
  }, [lessonId]);

  const persist = useCallback(() => {
    persistLocal();
    void persistServer();
  }, [persistLocal, persistServer]);

  const scheduleSave = useCallback(() => {
    persistLocal();
    if (saveTimer.current) window.clearTimeout(saveTimer.current);
    if (serverTimer.current) window.clearTimeout(serverTimer.current);
    saveTimer.current = window.setTimeout(persistLocal, 400);
    serverTimer.current = window.setTimeout(() => {
      void persistServer();
    }, 900);
  }, [persistLocal, persistServer]);

  useEffect(
    () => () => {
      if (saveTimer.current) window.clearTimeout(saveTimer.current);
      if (serverTimer.current) window.clearTimeout(serverTimer.current);
      persist();
    },
    [persist]
  );

  function run(cmd: string, value?: string) {
    editorRef.current?.focus();
    try {
      document.execCommand(cmd, false, value);
    } catch {
      /* ignore */
    }
    scheduleSave();
  }

  function insertTimestamp() {
    const el = editorRef.current;
    if (!el) return;
    el.focus();
    const stamp = fmt(currentSeconds);
    const html = `<p><span data-ts="${currentSeconds}" class="study-note-ts">▶ ${stamp}</span>&nbsp;</p>`;
    try {
      document.execCommand("insertHTML", false, html);
    } catch {
      el.innerHTML += html;
    }
    scheduleSave();
  }

  function insertCodeBlock(langId: string) {
    const el = editorRef.current;
    if (!el) return;
    el.focus();
    const meta = CODE_LANGS.find((l) => l.id === langId) || CODE_LANGS[0];
    const placeholder =
      langId === "plaintext"
        ? "Scrivi qui…"
        : langId === "python"
          ? "# scrivi qui"
          : langId === "sql"
            ? "-- scrivi qui"
            : langId === "bash"
              ? "# scrivi qui"
              : "// scrivi qui";
    const html = `<div class="study-note-code" data-lang="${escapeHtml(meta.id)}" contenteditable="false"><div class="study-note-code-bar" contenteditable="false"><span>${escapeHtml(meta.label)}</span></div><pre contenteditable="true" spellcheck="false"><code>${placeholder}</code></pre></div><p><br></p>`;
    try {
      document.execCommand("insertHTML", false, html);
    } catch {
      el.innerHTML += html;
    }
    setCodeOpen(false);
    scheduleSave();
    // Focus inside the new code block
    requestAnimationFrame(() => {
      const pre = el.querySelector(
        `.study-note-code[data-lang="${meta.id}"] pre`
      ) as HTMLElement | null;
      pre?.focus();
      const sel = window.getSelection();
      if (sel && pre) {
        const range = document.createRange();
        range.selectNodeContents(pre);
        range.collapse(false);
        sel.removeAllRanges();
        sel.addRange(range);
      }
    });
  }

  function closePops() {
    setColorOpen(false);
    setMarkOpen(false);
    setCodeOpen(false);
  }

  async function openInDocs() {
    if (openingDocs) return;
    setOpeningDocs(true);
    try {
      persist();
      const res = await fetch(`/api/docs/from-lesson/${lessonId}`, {
        method: "POST",
      });
      const json = await res.json();
      if (!res.ok || !json.docId) {
        throw new Error(json.error || "Impossibile aprire in Docs");
      }
      router.push(`/docs/${json.docId}`);
    } catch (e) {
      console.error(e);
      setOpeningDocs(false);
    }
  }

  return (
    <aside className="study-notes" aria-label="Appunti della lezione">
      <header className="study-notes-top">
        <div className="min-w-0">
          <p className="study-notes-kicker">
            <Pencil size={12} />
            Note pro
          </p>
          <h2 className="truncate">{lessonTitle}</h2>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            className="study-notes-close"
            aria-label="Apri in Docs"
            title="Apri in Docs"
            disabled={openingDocs}
            onClick={() => void openInDocs()}
          >
            {openingDocs ? (
              <Loader2 size={16} className="auth-spinner" />
            ) : (
              <ExternalLink size={16} />
            )}
          </button>
          <button
            type="button"
            className="study-notes-close"
            aria-label="Chiudi note"
            onClick={() => {
              persist();
              onClose();
            }}
          >
            <X size={16} />
          </button>
        </div>
      </header>

      <div className="study-notes-toolbar" role="toolbar" aria-label="Formattazione">
        <ToolBtn label="Titolo" onClick={() => run("formatBlock", "h2")}>
          <Heading2 size={15} />
        </ToolBtn>
        <ToolBtn label="Sottotitolo" onClick={() => run("formatBlock", "h3")}>
          <Heading3 size={15} />
        </ToolBtn>
        <ToolBtn label="Testo" onClick={() => run("formatBlock", "p")}>
          <Type size={15} />
        </ToolBtn>
        <span className="study-notes-sep" />
        <ToolBtn label="Grassetto" onClick={() => run("bold")}>
          <Bold size={15} />
        </ToolBtn>
        <ToolBtn label="Corsivo" onClick={() => run("italic")}>
          <Italic size={15} />
        </ToolBtn>
        <ToolBtn label="Sottolineato" onClick={() => run("underline")}>
          <Underline size={15} />
        </ToolBtn>
        <ToolBtn label="Barrato" onClick={() => run("strikeThrough")}>
          <Strikethrough size={15} />
        </ToolBtn>
        <span className="study-notes-sep" />
        <div className="relative">
          <ToolBtn
            label="Colore testo"
            active={colorOpen}
            onClick={() => {
              setColorOpen((v) => !v);
              setMarkOpen(false);
              setCodeOpen(false);
            }}
          >
            <Palette size={15} />
          </ToolBtn>
          {colorOpen && (
            <div className="study-notes-pop">
              {TEXT_COLORS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  title={c.label}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    if (c.value) run("foreColor", c.value);
                    else run("removeFormat");
                    setColorOpen(false);
                  }}
                >
                  <i style={{ background: c.value || "#e8ece0" }} />
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="relative">
          <ToolBtn
            label="Evidenzia"
            active={markOpen}
            onClick={() => {
              setMarkOpen((v) => !v);
              setColorOpen(false);
              setCodeOpen(false);
            }}
          >
            <Highlighter size={15} />
          </ToolBtn>
          {markOpen && (
            <div className="study-notes-pop">
              {HIGHLIGHTS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  title={c.label}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    if (c.value) run("hiliteColor", c.value);
                    else run("removeFormat");
                    setMarkOpen(false);
                  }}
                >
                  <i style={{ background: c.value || "#ffffff22" }} />
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="relative">
          <ToolBtn
            label="Blocco codice"
            active={codeOpen}
            onClick={() => {
              setCodeOpen((v) => !v);
              setColorOpen(false);
              setMarkOpen(false);
            }}
          >
            <Braces size={15} />
          </ToolBtn>
          {codeOpen && (
            <div className="study-notes-code-menu" role="menu">
              <p>Linguaggio</p>
              <ul>
                {CODE_LANGS.map((l) => (
                  <li key={l.id}>
                    <button
                      type="button"
                      role="menuitem"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => insertCodeBlock(l.id)}
                    >
                      <code>{l.id === "plaintext" ? "txt" : l.id}</code>
                      <span>{l.label}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
        <span className="study-notes-sep" />
        <ToolBtn label="Elenco" onClick={() => run("insertUnorderedList")}>
          <List size={15} />
        </ToolBtn>
        <ToolBtn
          label="Elenco numerato"
          onClick={() => run("insertOrderedList")}
        >
          <ListOrdered size={15} />
        </ToolBtn>
        <ToolBtn
          label="Citazione"
          onClick={() => run("formatBlock", "blockquote")}
        >
          <Quote size={15} />
        </ToolBtn>
        <ToolBtn label="Separatore" onClick={() => run("insertHorizontalRule")}>
          <Minus size={15} />
        </ToolBtn>
        <span className="study-notes-sep" />
        <ToolBtn label="Inserisci timestamp video" onClick={insertTimestamp}>
          <Clock size={15} />
        </ToolBtn>
      </div>

      <div
        ref={editorRef}
        className={cn("study-notes-editor", ready && "is-ready")}
        contentEditable
        suppressContentEditableWarning
        role="textbox"
        aria-multiline="true"
        aria-label="Scrivi i tuoi appunti"
        data-placeholder="Inizia a scrivere… titoli, colori, liste, codice e timestamp dal video."
        onInput={scheduleSave}
        onBlur={persist}
        onClick={closePops}
      />

      <footer className="study-notes-foot">
        {saveState === "saving"
          ? "Salvataggio…"
          : saveState === "error"
            ? "Offline · solo sul dispositivo"
            : saveState === "saved"
              ? "Salvato nell’archivio"
              : "Sync automatico"}
        {" · "}video {fmt(currentSeconds)}
        {" · "}
        <button
          type="button"
          className="underline underline-offset-2 hover:text-white"
          onClick={() => void openInDocs()}
          disabled={openingDocs}
        >
          Apri in Docs
        </button>
      </footer>
    </aside>
  );
}

/** Almost-fullscreen study layout: video + notes (1/3). Keeps children mounted. */
export function StudyProLayout({
  open,
  onClose,
  lessonId,
  lessonTitle,
  currentSeconds,
  children,
}: {
  open: boolean;
  onClose: () => void;
  lessonId: string;
  lessonTitle: string;
  currentSeconds: number;
  children: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  return (
    <div className={cn("study-pro-layout", open && "is-open")}>
      <div className="study-pro-video">{children}</div>
      {open && (
        <StudyNotesEditor
          lessonId={lessonId}
          lessonTitle={lessonTitle}
          currentSeconds={currentSeconds}
          onClose={onClose}
        />
      )}
    </div>
  );
}
