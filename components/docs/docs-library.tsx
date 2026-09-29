"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FilePlus2, FolderPlus, Files, Share2, Loader2, Search, Folder, ArrowUpRight, BookOpen, FileText, LayoutGrid, List, MoreHorizontal, Trash2, Pencil, FolderInput } from "lucide-react";
import { DialogSurface, ConfirmDialog } from "@/components/ui/dialog";
import { formatDocsDate, type DocsFolder, type DocsListItem } from "./docs-shared";
import "./docs.css";

const templates = [
  { id: "blank", title: "Pagina bianca", hint: "Parti da un’idea", sections: [] },
  { id: "lesson", title: "Appunti di lezione", hint: "Concetti, esempi, domande", sections: ["Concetti chiave", "Esempi e collegamenti", "Domande da chiarire"] },
  { id: "review", title: "Scheda di ripasso", hint: "Comprendi e ricorda", sections: ["In poche parole", "Da ricordare", "Mettiti alla prova"] },
];

export function DocsLibrary() {
  const router = useRouter();
  const [owned, setOwned] = useState<DocsListItem[]>([]);
  const [shared, setShared] = useState<DocsListItem[]>([]);
  const [folders, setFolders] = useState<DocsFolder[]>([]);
  const [tab, setTab] = useState<"mine" | "shared">("mine");
  const [folderId, setFolderId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("recent");
  const [view, setView] = useState("grid");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [folderOpen, setFolderOpen] = useState(false);
  const [name, setName] = useState("");
  const [selected, setSelected] = useState<DocsListItem | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [destination, setDestination] = useState("");
  const [dialogError, setDialogError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const [docsRes, foldersRes] = await Promise.all([fetch("/api/docs"), fetch("/api/docs/folders")]);
      const [docsJson, foldersJson] = await Promise.all([docsRes.json(), foldersRes.json()]);
      if (!docsRes.ok || !foldersRes.ok) throw new Error(docsJson.error || foldersJson.error || "Impossibile caricare i documenti");
      setOwned(docsJson.owned || []); setShared(docsJson.shared || []); setFolders(foldersJson.folders || []);
    } catch (e) { setError(e instanceof Error ? e.message : "Impossibile caricare Docs"); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const list = useMemo(() => (tab === "mine" ? owned : shared)
    .filter(d => tab === "shared" || !folderId || (folderId === "unfiled" ? !d.folderId : d.folderId === folderId))
    .filter(d => `${d.title} ${d.plainPreview || ""}`.toLocaleLowerCase("it").includes(query.trim().toLocaleLowerCase("it")))
    .sort((a, b) => sort === "title" ? a.title.localeCompare(b.title, "it") : +new Date(b.updatedAt) - +new Date(a.updatedAt)), [owned, shared, tab, folderId, query, sort]);

  async function createDoc(template = templates[0]) {
    if (busy) return;
    setBusy(true); setError(null);
    try {
      const res = await fetch("/api/docs", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({
        title: template.id === "blank" ? "Documento senza titolo" : template.title,
        folderId: tab === "mine" && folderId !== "unfiled" ? folderId : null,
        content: { type: "doc", content: template.sections.length ? template.sections.flatMap(text => [{ type: "heading", attrs: { level: 2 }, content: [{ type: "text", text }] }, { type: "paragraph" }]) : [{ type: "paragraph" }] },
      }) });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Creazione fallita");
      router.push(`/docs/${json.doc.id}`);
    } catch (e) { setError(e instanceof Error ? e.message : "Creazione fallita"); setBusy(false); }
  }

  async function createFolder(e: React.FormEvent) {
    e.preventDefault(); if (busy) return;
    setBusy(true); setDialogError(null);
    try {
      const res = await fetch("/api/docs/folders", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: name.trim() }) });
      const json = await res.json(); if (!res.ok) throw new Error(json.error || "Cartella non creata");
      setFolders(f => [...f, json.folder]); setFolderId(json.folder.id); setTab("mine"); setFolderOpen(false);
    } catch (e) { setDialogError(e instanceof Error ? e.message : "Errore"); }
    finally { setBusy(false); }
  }

  async function updateDoc(remove = false) {
    if (!selected || busy) return;
    setBusy(true); setDialogError(null);
    try {
      const res = await fetch(`/api/docs/${selected.id}`, { method: remove ? "DELETE" : "PATCH", headers: { "Content-Type": "application/json" }, body: remove ? undefined : JSON.stringify({ title: name.trim(), folderId: destination || null }) });
      if (!res.ok) throw new Error("Modifica non riuscita. Riprova.");
      setSelected(null); setDeleting(false); await load();
    } catch (e) { setDialogError(e instanceof Error ? e.message : "Errore"); }
    finally { setBusy(false); }
  }

  return <div className="docs-workspace app-enter">
    <header className="docs-workspace-header"><div><p className="docs-eyebrow">IL TUO SPAZIO DI SCRITTURA</p><h1>Le idee prendono forma.</h1><p className="docs-intro">Dagli appunti di una lezione a qualcosa di tuo.</p></div><button className="docs-btn docs-btn-primary" disabled={busy} onClick={() => void createDoc()}>{busy ? <Loader2 size={17} className="animate-spin"/> : <FilePlus2 size={17}/>} Nuovo documento</button></header>
    <section className="docs-templates" aria-label="Crea da un modello">{templates.map((t, i) => <button key={t.id} disabled={busy} onClick={() => void createDoc(t)}><span className={`docs-template-mark mark-${i}`}>{i === 0 ? <FilePlus2 size={24}/> : i === 1 ? <BookOpen size={24}/> : <Files size={24}/>}</span><span><strong>{t.title}</strong><small>{t.hint}</small></span><ArrowUpRight size={16}/></button>)}</section>
    <div className="docs-library-layout">
      <aside className="docs-library-sidebar"><p>LA TUA LIBRERIA</p><button aria-current={tab === "mine" && !folderId ? "page" : undefined} onClick={() => {setTab("mine");setFolderId(null);}}><Files size={16}/> Tutti i documenti <small>{owned.length}</small></button><button aria-current={tab === "shared" ? "page" : undefined} onClick={() => {setTab("shared");setFolderId(null);}}><Share2 size={16}/> Condivisi con me <small>{shared.length}</small></button><div className="docs-folder-heading"><p>CARTELLE</p><button aria-label="Nuova cartella" onClick={() => {setName("");setDialogError(null);setFolderOpen(true);}}><FolderPlus size={16}/></button></div><button aria-current={folderId === "unfiled" ? "page" : undefined} onClick={() => {setTab("mine");setFolderId("unfiled");}}><Folder size={16}/> Senza cartella</button>{folders.map(f => <button key={f.id} aria-current={folderId === f.id ? "page" : undefined} onClick={() => {setTab("mine");setFolderId(f.id);}}><Folder size={16}/><span>{f.name}</span></button>)}<div className="docs-library-tip"><BookOpen size={18}/><p>Hai già preso appunti?<br/><span>Apri una lezione e scegli «Apri in Docs».</span></p></div></aside>
      <section className="docs-library-main" aria-label="Documenti">
        <div className="docs-library-tools"><label className="docs-search"><Search size={16}/><input aria-label="Cerca documenti" placeholder="Cerca un titolo o un’idea…" value={query} onChange={e => setQuery(e.target.value)}/></label><select aria-label="Ordina documenti" value={sort} onChange={e => setSort(e.target.value)}><option value="recent">Ultima modifica</option><option value="title">Titolo A–Z</option></select><div className="docs-view-switch"><button aria-label="Vista griglia" aria-pressed={view === "grid"} onClick={() => setView("grid")}><LayoutGrid size={16}/></button><button aria-label="Vista elenco" aria-pressed={view === "list"} onClick={() => setView("list")}><List size={16}/></button></div></div>
        <div className="docs-results-title"><h2>{tab === "shared" ? "Condivisi con te" : folderId === "unfiled" ? "Senza cartella" : folders.find(f => f.id === folderId)?.name || "I tuoi documenti"}</h2><span>{list.length}</span></div>
        {error ? <div className="docs-empty" role="alert"><p>{error}</p><button className="docs-btn" onClick={() => void load()}>Riprova</button></div> : loading ? <div className="docs-loading" role="status"><Loader2 className="animate-spin" size={22}/> Caricamento documenti…</div> : list.length ? <div className={`docs-grid ${view === "list" ? "docs-list-view" : ""}`}>{list.map(doc => <article key={doc.id} className="docs-document"><Link href={`/docs/${doc.id}`} className="docs-card"><div className="docs-document-preview"><span><FileText size={16}/>{doc.sourceLessonId ? "APPUNTI DI LEZIONE" : "DOCUMENTO"}</span><strong>{doc.title}</strong><p>{doc.plainPreview || "Una pagina pronta per la tua prossima idea."}</p></div><div className="docs-document-caption"><h3>{doc.title}</h3><div className="docs-card-meta"><span>{formatDocsDate(doc.updatedAt)}</span><span>{doc.role === "owner" ? doc.sourceLessonId ? "Da una lezione" : "Personale" : doc.role === "edit" ? "Puoi modificare" : "Sola lettura"}</span></div></div></Link>{doc.role === "owner" && <button className="docs-document-menu" aria-label={`Gestisci ${doc.title}`} onClick={() => {setSelected(doc);setName(doc.title);setDestination(doc.folderId || "");setDialogError(null);}}><MoreHorizontal size={18}/></button>}</article>)}</div> : <div className="docs-empty"><FileText size={32}/><h3>{query ? "Nessun documento trovato" : tab === "shared" ? "Le idee migliori si condividono." : "La prossima idea parte da qui."}</h3><p>{query ? "Prova un altro titolo o una parola diversa." : tab === "shared" ? "I documenti condivisi con te compariranno in questo spazio." : "Crea un documento oppure porta qui gli appunti di una lezione."}</p>{query ? <button className="docs-btn" onClick={() => setQuery("")}>Cancella ricerca</button> : tab === "mine" && <button className="docs-btn docs-btn-primary" disabled={busy} onClick={() => void createDoc()}>Scrivi il primo documento</button>}</div>}
      </section>
    </div>
    <DialogSurface open={folderOpen} onClose={() => setFolderOpen(false)} title="Una cartella per le tue idee" description="Organizza i documenti per materia, corso o progetto." busy={busy}><form className="docs-share-panel" onSubmit={createFolder}><label>Nome cartella<input required maxLength={100} value={name} onChange={e => setName(e.target.value)} placeholder="Es. Informatica"/></label>{dialogError && <p className="docs-error" role="alert">{dialogError}</p>}<button className="docs-btn docs-btn-primary" disabled={busy || !name.trim()}><FolderPlus size={16}/> Crea cartella</button></form></DialogSurface>
    <DialogSurface open={!!selected && !deleting} onClose={() => setSelected(null)} title="Organizza documento" busy={busy}><form className="docs-share-panel" onSubmit={e => {e.preventDefault();void updateDoc();}}><label><Pencil size={14}/> Titolo<input required maxLength={200} value={name} onChange={e => setName(e.target.value)}/></label><label><FolderInput size={14}/> Cartella<select value={destination} onChange={e => setDestination(e.target.value)}><option value="">Senza cartella</option>{folders.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}</select></label>{dialogError && <p className="docs-error" role="alert">{dialogError}</p>}<div className="docs-dialog-actions"><button type="button" className="docs-btn docs-danger" onClick={() => {setDialogError(null);setDeleting(true);}}><Trash2 size={15}/> Elimina</button><button className="docs-btn docs-btn-primary" disabled={busy || !name.trim()}>Salva modifiche</button></div></form></DialogSurface>
    <ConfirmDialog open={deleting} onClose={() => setDeleting(false)} onConfirm={() => void updateDoc(true)} busy={busy} error={dialogError} title="Eliminare il documento?" description={`«${selected?.title || "Documento"}» verrà eliminato per tutti i collaboratori. Questa azione non può essere annullata.`}/>
  </div>;
}
