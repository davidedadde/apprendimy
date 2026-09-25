"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { GraduationCap, MessageSquare, PanelLeft, Pin, Plus, Search, Trash2 } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { TUTOR_HANDOFF_KEY } from "@/components/tutor-dock";
import { TutorComposer, TutorEmptyHero, TutorError, TutorMessages, TutorSuggestions, useTutorChat } from "@/components/tutor-chat";
import { useTutorPageContext } from "@/components/use-tutor-page-context";
import { ConfirmDialog, DialogSurface } from "@/components/ui/dialog";

type ThreadRow = { id: string; title: string | null; preview?: string | null; createdAt: string };
const PINNED_KEY = "apprendimy:tutor-pinned";

export function TutorClient() {
  const search = useSearchParams();
  const pageCtx = useTutorPageContext({
    enrollmentId: search.get("enrollment"),
    lessonId: search.get("lesson"),
  });
  const [threads, setThreads] = useState<ThreadRow[]>([]);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [query, setQuery] = useState("");
  const [pinned, setPinned] = useState<string[]>([]);
  const [historyState, setHistoryState] = useState("loading");
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const refreshThreads = useCallback(async () => {
    try {
      const res = await fetch("/api/tutor/threads");
      if (!res.ok) throw new Error();
      const data = await res.json(); setThreads(data.threads || []); setHistoryState("ready");
    } catch { setHistoryState("error"); }
  }, []);
  const chat = useTutorChat({
    enrollmentId: pageCtx.enrollmentId,
    lessonId: pageCtx.lessonId,
    surface: pageCtx.surface,
    contextLabel: pageCtx.label,
    pathname: pageCtx.pathname,
    tab: pageCtx.tab,
    suggestions: pageCtx.suggestions,
    onThreadChange: () => void refreshThreads(),
  });
  useEffect(() => {
    try { const saved = JSON.parse(localStorage.getItem(PINNED_KEY) || "[]"); if (Array.isArray(saved)) setPinned(saved.filter(id => typeof id === "string")); } catch { /* Optional local preference. */ }
    void refreshThreads();
  }, [refreshThreads]);
  const handoffDone = useRef(false);
  const { loadThread, setInput } = chat;
  useEffect(() => {
    if (handoffDone.current) return;
    handoffDone.current = true;
    try {
      const raw = sessionStorage.getItem(TUTOR_HANDOFF_KEY);
      if (!raw) return;
      sessionStorage.removeItem(TUTOR_HANDOFF_KEY);
      const h = JSON.parse(raw);
      if (typeof h.threadId === "string") void loadThread(h.threadId);
      if (typeof h.input === "string") setInput(h.input);
    } catch { /* Storage may be unavailable. */ }
  }, [loadThread, setInput]);
  function pin(id: string) {
    const next = pinned.includes(id) ? pinned.filter(p => p !== id) : [...pinned, id];
    setPinned(next); try { localStorage.setItem(PINNED_KEY, JSON.stringify(next)); } catch { /* Session preference still works. */ }
  }
  async function remove() {
    if (!deleteId || deleting) return;
    setDeleting(true); setDeleteError(null);
    try {
      const res = await fetch(`/api/tutor/threads?id=${encodeURIComponent(deleteId)}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Non è stato possibile eliminare la conversazione. Riprova.");
      if (chat.threadId === deleteId) chat.newChat();
      setThreads(t => t.filter(r => r.id !== deleteId));
      if (pinned.includes(deleteId)) pin(deleteId);
      setDeleteId(null);
    } catch (e) { setDeleteError(e instanceof Error ? e.message : "Operazione non riuscita."); }
    finally { setDeleting(false); }
  }
  const visible = threads.filter(t => (t.title || "Conversazione").toLocaleLowerCase("it").includes(query.toLocaleLowerCase("it"))).sort((a, b) => Number(pinned.includes(b.id)) - Number(pinned.includes(a.id)));
  const subtitle = pageCtx.lessonTitle
    ? `Lezione · ${pageCtx.lessonTitle}`
    : pageCtx.courseTitle
      ? `Corso · ${pageCtx.courseTitle}`
      : pageCtx.label || "Il tuo compagno di studio e dell’app";
  const sidebar = <div className="tutor-history">
    <div className="tutor-history-top"><span>Le tue conversazioni</span><button className="app-icon-button hidden md:inline-flex" aria-label="Nascondi cronologia" onClick={() => setCollapsed(true)}><PanelLeft size={17} /></button></div>
    <button className="tutor-new-chat" onClick={() => { chat.newChat(); setHistoryOpen(false); }}><Plus size={17} />Nuova conversazione</button>
    <label className="tutor-history-search"><Search size={15} /><input aria-label="Cerca nella cronologia" placeholder="Cerca una conversazione" value={query} onChange={e => setQuery(e.target.value)} /></label>
    <div className="tutor-history-list">
      {historyState === "loading" && <div aria-label="Caricamento cronologia" className="space-y-3 px-2 pt-4">{[1, 2, 3].map(i => <div key={i} className="app-skeleton h-10 rounded-xl" />)}</div>}
      {historyState === "error" && <div className="app-empty"><p>La cronologia non è disponibile.</p><button onClick={() => void refreshThreads()}>Riprova</button></div>}
      {historyState === "ready" && !visible.length && <div className="app-empty"><MessageSquare size={25} /><p>{query ? "Nessuna conversazione trovata" : "Le idee restano qui."}</p><span>{query ? "Prova con un’altra parola." : "Le tue chat appariranno in questo spazio."}</span></div>}
      <ul>{visible.map(t => <li key={t.id} className="tutor-history-row" data-active={chat.threadId === t.id}>
        <button className="tutor-history-link" disabled={chat.loading} onClick={() => { void chat.loadThread(t.id); setHistoryOpen(false); }}><span>{pinned.includes(t.id) && <Pin size={11} />}{t.title || "Conversazione"}</span><small>{new Date(t.createdAt).toLocaleDateString("it-IT", { day: "numeric", month: "short" })}</small></button>
        <div className="tutor-history-actions"><button aria-label={pinned.includes(t.id) ? "Rimuovi dai fissati" : "Fissa conversazione"} aria-pressed={pinned.includes(t.id)} onClick={() => pin(t.id)}><Pin size={14} /></button><button aria-label={`Elimina ${t.title || "conversazione"}`} onClick={() => { setDeleteError(null); setDeleteId(t.id); }}><Trash2 size={14} /></button></div>
      </li>)}</ul>
    </div>
    <p className="tutor-history-footnote">Uno spazio per tornare sulle tue idee.</p>
  </div>;
  return <div className="tutor-studio">
    <AnimatePresence initial={false}>{!collapsed && <motion.aside initial={{ width: 0, opacity: 0 }} animate={{ width: 264, opacity: 1 }} exit={{ width: 0, opacity: 0 }} transition={{ duration: .24, ease: [.22, 1, .36, 1] }} className="tutor-desktop-history"><div className="h-full w-[264px]">{sidebar}</div></motion.aside>}</AnimatePresence>
    <DialogSurface open={historyOpen} onClose={() => setHistoryOpen(false)} title="Cronologia" className="tutor-history-dialog">{sidebar}</DialogSurface>
    <section className="tutor-conversation" aria-label="Tutor">
      <header className="tutor-conversation-header"><button className="app-icon-button md:hidden" onClick={() => setHistoryOpen(true)} aria-label="Apri cronologia"><PanelLeft size={18} /></button>{collapsed && <button className="app-icon-button hidden md:inline-flex" onClick={() => setCollapsed(false)} aria-label="Mostra cronologia"><PanelLeft size={18} /></button>}<span className="tutor-header-symbol"><GraduationCap size={18} /></span><div><h1>Tutor</h1><p>{subtitle}</p></div><button className="app-icon-button ml-auto" aria-label="Nuova conversazione" onClick={chat.newChat}><Plus size={20} /></button></header>
      <div className="tutor-conversation-scroll">{chat.isEmpty ? <div className="tutor-welcome"><TutorEmptyHero /></div> : <div className="tutor-reading-width"><TutorMessages messages={chat.messages} loading={chat.loading} /></div>}</div>
      <div className="tutor-composer-zone"><div className="tutor-reading-width">
        <TutorError error={chat.error} onRetry={chat.canRetry ? chat.retry : undefined} />
        {chat.isEmpty && <div className="mb-4"><TutorSuggestions items={chat.suggestions} onPick={chat.setInput} chips /></div>}
        <TutorComposer
          input={chat.input}
          setInput={chat.setInput}
          loading={chat.loading}
          uploading={chat.uploading}
          onSend={() => void chat.send()}
          hideHint
          contextLabel={pageCtx.label}
          courseTitle={pageCtx.courseTitle}
          lessonTitle={pageCtx.lessonTitle}
          attachments={chat.attachments}
          onAddFiles={chat.addFiles}
          onRemoveAttachment={chat.removeAttachment}
        />
        <p className="tutor-disclaimer">Il tutor può sbagliare. Verifica le informazioni importanti.</p>
      </div></div>
    </section>
    <ConfirmDialog open={Boolean(deleteId)} onClose={() => setDeleteId(null)} onConfirm={() => void remove()} title="Eliminare la conversazione?" description="La chat verrà rimossa dalla cronologia. Questa operazione non può essere annullata." busy={deleting} error={deleteError} />
  </div>;
}
