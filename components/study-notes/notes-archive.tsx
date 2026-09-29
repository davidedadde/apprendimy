"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronDown,
  Download,
  ExternalLink,
  FileText,
  Loader2,
  NotebookPen,
  Pencil,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { triggerBrowserDownload } from "@/lib/notes";
import { cn } from "@/lib/utils";

export type NoteListItem = {
  id: string;
  lessonId: string;
  lessonTitle: string;
  enrollmentId: string;
  courseTitle: string;
  preview: string;
  hasContent: boolean;
  updatedAt: string;
  createdAt: string;
};

type DownloadFormat = "pdf" | "docx" | "html" | "txt";

function OpenInDocsButton({ lessonId }: { lessonId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      disabled={busy}
      onClick={() => {
        if (busy) return;
        setBusy(true);
        void (async () => {
          try {
            const res = await fetch(`/api/docs/from-lesson/${lessonId}`, {
              method: "POST",
            });
            const json = await res.json();
            if (!res.ok || !json.docId) throw new Error(json.error || "Errore");
            router.push(`/docs/${json.docId}`);
          } catch {
            setBusy(false);
          }
        })();
      }}
    >
      {busy ? <Loader2 size={15} className="auth-spinner" /> : <ExternalLink size={15} />}
      Docs
    </button>
  );
}

const DOWNLOAD_FORMATS: {
  id: DownloadFormat;
  label: string;
  hint: string;
}[] = [
  { id: "pdf", label: "PDF", hint: "Pronto da stampare o condividere" },
  { id: "docx", label: "Word", hint: "Modificabile in Microsoft Word" },
  { id: "html", label: "HTML", hint: "Pagina web con formattazione" },
  { id: "txt", label: "TXT", hint: "Solo testo, senza stili" },
];

function formatDate(iso: string) {
  try {
    return new Intl.DateTimeFormat("it-IT", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function NoteDownloadMenu({
  item,
  busy,
  onDownload,
}: {
  item: NoteListItem;
  busy: boolean;
  onDownload: (item: NoteListItem, format: DownloadFormat) => void;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("pointerdown", close);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", close);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="notes-archive-download">
      <button
        type="button"
        disabled={busy}
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen((v) => !v)}
      >
        {busy ? (
          <Loader2 size={15} className="animate-spin" />
        ) : (
          <Download size={15} />
        )}
        {busy ? "Scarico…" : "Scarica"}
        <ChevronDown
          size={14}
          className={cn("notes-archive-download-chevron", open && "is-open")}
        />
      </button>
      {open ? (
        <div className="notes-archive-download-menu" role="menu">
          <p>Formato</p>
          {DOWNLOAD_FORMATS.map((f) => (
            <button
              key={f.id}
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                onDownload(item, f.id);
              }}
            >
              <span>{f.label}</span>
              <span>{f.hint}</span>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function NotesArchive({
  query,
  onQueryChange,
}: {
  query: string;
  onQueryChange: (q: string) => void;
}) {
  const [notes, setNotes] = useState<NoteListItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [viewing, setViewing] = useState<{
    item: NoteListItem;
    html: string;
  } | null>(null);
  const [viewLoading, setViewLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      await migrateLocalNotes();
      const res = await fetch("/api/notes");
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Errore");
      setNotes(json.notes || []);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Non riesco a caricare gli appunti."
      );
      setNotes([]);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    if (!notes) return [];
    const q = query.trim().toLowerCase();
    if (!q) return notes;
    return notes.filter(
      (n) =>
        n.lessonTitle.toLowerCase().includes(q) ||
        n.courseTitle.toLowerCase().includes(q) ||
        (n.preview || "").toLowerCase().includes(q)
    );
  }, [notes, query]);

  async function openView(item: NoteListItem) {
    setViewLoading(true);
    setViewing({ item, html: "" });
    try {
      const res = await fetch(`/api/notes/${item.lessonId}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Errore");
      setViewing({ item, html: json.html || "" });
    } catch {
      setViewing({ item, html: "<p>Impossibile caricare l’appunto.</p>" });
    } finally {
      setViewLoading(false);
    }
  }

  async function downloadNote(item: NoteListItem, format: DownloadFormat) {
    setBusyId(item.lessonId);
    try {
      const res = await fetch(`/api/notes/${item.lessonId}/export`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ format }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Esportazione fallita");
      }
      const blob = await res.blob();
      const cd = res.headers.get("Content-Disposition") || "";
      const match = cd.match(/filename="([^"]+)"/);
      const ext =
        format === "docx" ? "docx" : format === "html" ? "html" : format;
      const filename =
        match?.[1] ||
        `${item.lessonTitle.slice(0, 40).replace(/\s+/g, "-") || "appunto"}.${ext}`;
      triggerBrowserDownload(filename, blob);
    } catch {
      /* ignore */
    } finally {
      setBusyId(null);
    }
  }

  async function deleteNote(item: NoteListItem) {
    if (
      !window.confirm(
        `Eliminare gli appunti di “${item.lessonTitle}”? L’azione non si può annullare.`
      )
    ) {
      return;
    }
    setBusyId(item.lessonId);
    try {
      const res = await fetch(`/api/notes/${item.lessonId}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("delete failed");
      try {
        localStorage.removeItem(`apprendimy:lesson-notes:${item.lessonId}`);
      } catch {
        /* ignore */
      }
      setNotes((prev) =>
        prev ? prev.filter((n) => n.lessonId !== item.lessonId) : prev
      );
      if (viewing?.item.lessonId === item.lessonId) setViewing(null);
    } catch {
      /* ignore */
    } finally {
      setBusyId(null);
    }
  }

  if (notes === null) {
    return (
      <div className="notes-archive-loading">
        <Loader2 size={22} className="animate-spin" />
        <span>Carico i tuoi appunti…</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="app-empty">
        <NotebookPen size={28} />
        <p>{error}</p>
        <button type="button" onClick={() => void load()}>
          Riprova
        </button>
      </div>
    );
  }

  return (
    <>
      <div className="dispensa-search">
        <Search size={20} />
        <input
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          placeholder="Cerca per lezione, corso o testo…"
          aria-label="Cerca nei tuoi appunti"
        />
        {query ? (
          <button
            type="button"
            onClick={() => onQueryChange("")}
            aria-label="Cancella"
          >
            <X size={18} />
          </button>
        ) : null}
      </div>

      <div className="dispensa-results-heading">
        <h2>
          {query ? "Risultati" : "Archivio privato"}
          <span>{filtered.length}</span>
        </h2>
      </div>

      {filtered.length ? (
        <ul className="notes-archive-list">
          {filtered.map((item) => (
            <li key={item.id}>
              <article className="notes-archive-card">
                <div className="notes-archive-card-main">
                  <p className="notes-archive-course">{item.courseTitle}</p>
                  <h3>{item.lessonTitle}</h3>
                  <p className="notes-archive-preview">
                    {item.preview || "Appunto senza anteprima"}
                  </p>
                  <time dateTime={item.updatedAt}>
                    Aggiornato {formatDate(item.updatedAt)}
                  </time>
                </div>
                <div className="notes-archive-actions">
                  <button
                    type="button"
                    onClick={() => void openView(item)}
                    disabled={busyId === item.lessonId}
                  >
                    <FileText size={15} />
                    Vedi
                  </button>
                  <Link href={`/watch/${item.lessonId}?notes=1`}>
                    <Pencil size={15} />
                    Modifica
                  </Link>
                  <OpenInDocsButton lessonId={item.lessonId} />
                  <NoteDownloadMenu
                    item={item}
                    busy={busyId === item.lessonId}
                    onDownload={(it, format) => void downloadNote(it, format)}
                  />
                  <button
                    type="button"
                    className="is-danger"
                    onClick={() => void deleteNote(item)}
                    disabled={busyId === item.lessonId}
                  >
                    <Trash2 size={15} />
                    Elimina
                  </button>
                </div>
              </article>
            </li>
          ))}
        </ul>
      ) : (
        <div className="app-empty">
          <NotebookPen size={28} />
          <p>
            {query
              ? `Nessun appunto per “${query}”.`
              : "Non hai ancora appunti salvati."}
          </p>
          <span>
            Apri una lezione, attiva le note pro e scrivi: compariranno qui
            collegati al corso.
          </span>
          {!query ? (
            <Link href="/corsi" className="notes-archive-cta">
              Vai ai corsi
            </Link>
          ) : (
            <button type="button" onClick={() => onQueryChange("")}>
              Mostra tutto
            </button>
          )}
        </div>
      )}

      {viewing ? (
        <div
          className="notes-archive-modal"
          role="dialog"
          aria-modal="true"
          aria-label={viewing.item.lessonTitle}
        >
          <button
            type="button"
            className="notes-archive-modal-backdrop"
            aria-label="Chiudi"
            onClick={() => setViewing(null)}
          />
          <div className="notes-archive-modal-panel">
            <header>
              <div className="min-w-0">
                <p>{viewing.item.courseTitle}</p>
                <h2>{viewing.item.lessonTitle}</h2>
              </div>
              <div className="notes-archive-modal-tools">
                <Link href={`/watch/${viewing.item.lessonId}?notes=1`}>
                  <Pencil size={15} />
                  Modifica
                </Link>
                <Link href={`/watch/${viewing.item.lessonId}`}>
                  <ExternalLink size={15} />
                  Lezione
                </Link>
                <button
                  type="button"
                  aria-label="Chiudi"
                  onClick={() => setViewing(null)}
                >
                  <X size={18} />
                </button>
              </div>
            </header>
            <div className="notes-archive-modal-body">
              {viewLoading ? (
                <div className="notes-archive-loading">
                  <Loader2 size={20} className="animate-spin" />
                </div>
              ) : (
                <div
                  className="notes-archive-html"
                  dangerouslySetInnerHTML={{ __html: viewing.html }}
                />
              )}
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}

async function migrateLocalNotes() {
  if (typeof window === "undefined") return;
  const FLAG = "apprendimy:notes-migrated-v1";
  try {
    if (localStorage.getItem(FLAG)) return;
  } catch {
    return;
  }

  const items: { lessonId: string; html: string }[] = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key?.startsWith("apprendimy:lesson-notes:")) continue;
      const lessonId = key.slice("apprendimy:lesson-notes:".length);
      const html = localStorage.getItem(key);
      if (!lessonId || !html?.trim()) continue;
      items.push({ lessonId, html });
    }
  } catch {
    return;
  }

  if (!items.length) {
    try {
      localStorage.setItem(FLAG, "1");
    } catch {
      /* ignore */
    }
    return;
  }

  try {
    await fetch("/api/notes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ items }),
    });
    localStorage.setItem(FLAG, "1");
  } catch {
    /* retry next visit */
  }
}
