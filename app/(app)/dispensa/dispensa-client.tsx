"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  BookMarked,
  Camera,
  FileStack,
  FileText,
  Lock,
  NotebookPen,
  Search,
  X,
} from "lucide-react";
import { NotesArchive } from "@/components/study-notes/notes-archive";
import {
  DISPENSA_CATEGORIES,
  DISPENSA_ITEMS,
  DISPENSA_KIND_LABEL,
  listDispensa,
  type DispensaCategoryId,
  type DispensaKind,
} from "@/lib/dispensa";
import { cn } from "@/lib/utils";

const KIND_ICONS: Record<DispensaKind, typeof FileText> = {
  libro: BookMarked,
  pagine: Camera,
  dispensa: NotebookPen,
  manuale: FileStack,
  schede: FileText,
};

type Mode = "pubblica" | "appunti";

export function DispensaClient() {
  const [mode, setMode] = useState<Mode>("pubblica");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<DispensaCategoryId | "all">("all");
  const [kind, setKind] = useState<DispensaKind | "all">("all");
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    if (p.get("sezione") === "appunti" || p.get("tab") === "appunti") {
      setMode("appunti");
    }
  }, []);

  function switchMode(next: Mode) {
    setMode(next);
    setQuery("");
    const url = new URL(window.location.href);
    if (next === "appunti") url.searchParams.set("sezione", "appunti");
    else url.searchParams.delete("sezione");
    window.history.replaceState({}, "", url.pathname + url.search);
  }

  const items = useMemo(
    () =>
      listDispensa({
        category,
        kind,
        q: query,
      }),
    [category, kind, query]
  );

  const kinds = useMemo(() => {
    const set = new Set(DISPENSA_ITEMS.map((i) => i.kind));
    return Array.from(set) as DispensaKind[];
  }, []);

  return (
    <div className="dispensa-studio app-enter">
      <header className="dispensa-intro">
        <div>
          <p className="app-kicker">MATERIALI DI STUDIO</p>
          <h1>
            La tua<br />
            <span>Dispensa.</span>
          </h1>
          <p>
            {mode === "pubblica"
              ? "PDF, pagine da libri, manuali e schede per esami, superiori, patente B e concorsi. Scarica o studia con il tutor."
              : "Tutti gli appunti che hai preso nelle lezioni: privati, collegati al corso, da rivedere, scaricare o modificare."}
          </p>
        </div>
        <div className="dispensa-art" aria-hidden="true">
          <span className="dispensa-art-label">
            {mode === "pubblica" ? "ARCHIVIO DIDATTICO" : "APPUNTI PRIVATI"}
          </span>
          <div className="dispensa-art-stack">
            <i />
            <i />
            <i />
          </div>
          <span className="dispensa-art-caption">
            {mode === "pubblica"
              ? `${DISPENSA_ITEMS.length} file pronti`
              : "Solo tu li vedi"}
          </span>
        </div>
      </header>

      <div
        className="dispensa-mode-tabs"
        role="tablist"
        aria-label="Sezione dispensa"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mode === "pubblica"}
          onClick={() => switchMode("pubblica")}
        >
          <FileStack size={16} />
          Dispensa pubblica
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "appunti"}
          onClick={() => switchMode("appunti")}
        >
          <Lock size={16} />
          I tuoi appunti
        </button>
      </div>

      {mode === "appunti" ? (
        <NotesArchive query={query} onQueryChange={setQuery} />
      ) : (
        <>
          <div className="dispensa-search">
            <Search size={20} />
            <input
              ref={input}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cerca patente, matematica, medicina…"
              aria-label="Cerca nella dispensa"
            />
            {query ? (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Cancella"
              >
                <X size={18} />
              </button>
            ) : null}
          </div>

          <div className="dispensa-filters" aria-label="Categorie">
            <button
              type="button"
              aria-pressed={category === "all"}
              onClick={() => setCategory("all")}
            >
              Tutte
            </button>
            {DISPENSA_CATEGORIES.map((c) => (
              <button
                key={c.id}
                type="button"
                aria-pressed={category === c.id}
                onClick={() => setCategory(c.id)}
                title={c.hint}
              >
                {c.label}
              </button>
            ))}
          </div>

          <div className="dispensa-kind-row" aria-label="Tipo di file">
            <button
              type="button"
              aria-pressed={kind === "all"}
              onClick={() => setKind("all")}
            >
              Ogni formato
            </button>
            {kinds.map((k) => (
              <button
                key={k}
                type="button"
                aria-pressed={kind === k}
                onClick={() => setKind(k)}
              >
                {DISPENSA_KIND_LABEL[k]}
              </button>
            ))}
          </div>

          <div className="dispensa-results-heading">
            <h2>
              {query ? "Risultati" : "In archivio"}
              <span>{items.length}</span>
            </h2>
          </div>

          {items.length ? (
            <ul className="dispensa-grid">
              {items.map((item) => {
                const Icon = KIND_ICONS[item.kind];
                const cat =
                  DISPENSA_CATEGORIES.find((c) => c.id === item.category)
                    ?.label || item.category;
                return (
                  <li key={item.slug}>
                    <Link
                      href={`/dispensa/${item.slug}`}
                      className="dispensa-card"
                    >
                      <div
                        className="dispensa-card-cover"
                        data-kind={item.kind}
                      >
                        <span className="dispensa-card-kind">
                          <Icon size={14} />
                          {DISPENSA_KIND_LABEL[item.kind]}
                        </span>
                        <strong>{item.subject}</strong>
                        <em>{item.pages} pag.</em>
                      </div>
                      <div className="dispensa-card-body">
                        <h3>{item.title}</h3>
                        <p>{item.summary}</p>
                        <div className="dispensa-card-meta">
                          <span>{cat}</span>
                          <span>{item.level}</span>
                        </div>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="app-empty">
              <FileStack size={28} />
              <p>Nessun file per “{query || "questa selezione"}”.</p>
              <span>Prova un’altra parola o categoria.</span>
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setCategory("all");
                  setKind("all");
                }}
              >
                Mostra tutto
              </button>
            </div>
          )}

          <div className="dispensa-footnote">
            <NotebookPen size={18} />
            <p>
              Materiali didattici Apprendimy per ripasso.
              <span>
                Non sostituiscono testi ufficiali (es. Codice della Strada
                aggiornato o libri di adozione). Usali con il tutor per
                esercitarti.
              </span>
            </p>
          </div>
        </>
      )}
    </div>
  );
}

export function DispensaKindBadge({
  kind,
  className,
}: {
  kind: DispensaKind;
  className?: string;
}) {
  const Icon = KIND_ICONS[kind];
  return (
    <span className={cn("dispensa-badge", className)}>
      <Icon size={13} />
      {DISPENSA_KIND_LABEL[kind]}
    </span>
  );
}
