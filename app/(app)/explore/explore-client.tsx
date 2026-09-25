"use client";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import Link from "next/link";
import { ArrowUp, ArrowUpRight, BookOpen, Compass, Search, Users, X } from "lucide-react";
import { NewPathButton } from "@/components/new-path-button";
import { normalizeCourseColor } from "@/lib/course-colors";

type Course = { id: string; title: string; summary: string | null; coverUrl: string | null; accentColor: string; voteScore: number; shareSlug: string | null; lessonCount: number; author: string; voted: boolean; createdAt: string };
const topics = ["JavaScript", "Python", "React", "SQL", "Calcolo", "Algebra lineare", "Machine learning", "CS50", "HTML", "Deep learning"];
export function ExploreClient() {
  const [query, setQuery] = useState("");
  const [debounced, setDebounced] = useState("");
  const [sort, setSort] = useState("trending");
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [voteError, setVoteError] = useState<string | null>(null);
  const [reload, setReload] = useState(0);
  const votesPending = useRef(new Set<string>());
  const request = useRef<AbortController | null>(null);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => { const t = setTimeout(() => setDebounced(query.trim()), 250); return () => clearTimeout(t); }, [query]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === "/" && !(e.target as HTMLElement).closest("input,textarea,[contenteditable=true]")) { e.preventDefault(); input.current?.focus(); } };
    window.addEventListener("keydown", key); return () => window.removeEventListener("keydown", key);
  }, []);
  const load = useCallback(async () => {
    request.current?.abort();
    const controller = new AbortController(); request.current = controller;
    setLoading(true); setError(null);
    try {
      const res = await fetch(`/api/explore?q=${encodeURIComponent(debounced)}&sort=${sort}`, { signal: controller.signal });
      const data = await res.json();
      if (!res.ok || data.error) throw new Error(data.error || "La community non è disponibile in questo momento.");
      if (!controller.signal.aborted) setCourses(data.courses || []);
    } catch (e) { if (!controller.signal.aborted) setError(e instanceof Error ? e.message : "Controlla la connessione e riprova."); }
    finally { if (!controller.signal.aborted) setLoading(false); }
  }, [debounced, sort]);
  useEffect(() => { void load(); return () => request.current?.abort(); }, [load, reload]);
  async function vote(c: Course) {
    if (votesPending.current.has(c.id)) return;
    votesPending.current.add(c.id); setVoteError(null);
    setCourses(rows => rows.map(r => r.id === c.id ? { ...r, voted: !c.voted, voteScore: Math.max(0, c.voteScore + (c.voted ? -1 : 1)) } : r));
    try {
      const res = await fetch(`/api/courses/${c.id}/vote`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ value: c.voted ? 0 : 1 }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Il voto non è stato salvato. Riprova.");
      setCourses(rows => rows.map(r => r.id === c.id ? { ...r, voted: data.voted, voteScore: data.voteScore } : r).filter(r => sort !== "voted" || r.voted).sort((a, b) => sort === "new" ? Date.parse(b.createdAt) - Date.parse(a.createdAt) : b.voteScore - a.voteScore));
    } catch (e) { setCourses(rows => rows.map(r => r.id === c.id ? c : r)); setVoteError(e instanceof Error ? e.message : "Voto non salvato."); }
    finally { votesPending.current.delete(c.id); }
  }
  return <div className="explore-studio app-enter">
    <header className="explore-intro"><div><p className="app-kicker">CURIOSITÀ CONDIVISE</p><h1>Il bello di imparare.<br /><span>Insieme.</span></h1><p>Percorsi creati da persone curiose come te.<br />Scopri una nuova passione. Condividi quello che sai.</p></div><div className="explore-community-art" aria-hidden="true"><span className="explore-art-label">DA UNA PERSONA ALL’ALTRA</span><i>↗</i><i>+</i><i>∞</i><span className="explore-art-caption">Le idee crescono quando circolano.</span></div></header>
    <div className="explore-search"><Search size={21} /><input ref={input} value={query} onChange={e => setQuery(e.target.value)} placeholder="Cosa ti incuriosisce oggi?" aria-label="Cerca percorsi pubblici" />{query ? <button onClick={() => setQuery("")} aria-label="Cancella ricerca"><X size={19} /></button> : <kbd>/</kbd>}</div>
    <div className="explore-topics" aria-label="Argomenti suggeriti">{topics.map(t => <button key={t} aria-pressed={query === t} onClick={() => setQuery(query === t ? "" : t)}>{t}<ArrowUpRight size={12} /></button>)}</div>
    <div className="explore-results-heading"><h2>{query ? "La tua ricerca" : "Dalla community"}{!loading && !error && <span>{courses.length}</span>}</h2><div className="app-segmented">{[["trending", "Più apprezzati"], ["new", "Nuovi"], ["voted", "I tuoi voti"]].map(([id, label]) => <button key={id} aria-pressed={sort === id} onClick={() => setSort(id)}>{label}</button>)}</div></div>
    {voteError && <p className="app-status app-status-error mb-5" role="alert">{voteError}</p>}
    {loading ? <div className="explore-courses" aria-busy="true" aria-label="Caricamento percorsi">{[1, 2, 3].map(n => <div key={n}><div className="app-skeleton aspect-[16/10] rounded-3xl" /><div className="app-skeleton mt-4 h-5 w-3/4" /><div className="app-skeleton mt-3 h-3 w-1/2" /></div>)}</div> : error ? <div className="app-empty"><Compass size={30} /><h2>Una piccola pausa.</h2><p role="alert">{error}</p><button onClick={() => setReload(n => n + 1)}>Riprova</button></div> : courses.length ? <ul className="explore-courses">{courses.map(c => <li key={c.id}><PublicCourse course={c} onVote={() => void vote(c)} /></li>)}</ul> : <div className="explore-empty"><span><Users size={27} /></span><div><h3>{query ? "Questa curiosità aspetta un percorso." : sort === "voted" ? "Le tue scoperte migliori, qui." : "La community comincia da te."}</h3><p>{query ? "Prova un altro argomento oppure crea il tuo percorso e condividilo." : sort === "voted" ? "Vota i percorsi che trovi utili: li ritroverai in questa sezione." : "Non ci sono ancora percorsi pubblici. Il tuo potrebbe ispirare qualcun altro."}</p>{query || sort === "voted" ? <button onClick={() => { setQuery(""); setSort("trending"); }}>Esplora tutti i percorsi <ArrowUpRight size={14} /></button> : <NewPathButton size="sm" />}</div></div>}
    <div className="explore-invitation"><BookOpen size={22} /><p>Hai trovato risorse che meritano di essere condivise?<span>Riuniscile in un percorso pubblico. Qualcuno ti sarà grato.</span></p><NewPathButton size="sm" /></div>
  </div>;
}
function PublicCourse({ course: c, onVote }: { course: Course; onVote: () => void }) {
  const [failed, setFailed] = useState(false);
  return <article className="public-course" style={{ "--course-accent": normalizeCourseColor(c.accentColor) } as CSSProperties}><Link href={c.shareSlug ? `/c/${c.shareSlug}` : `/study/${c.id}`} className="public-course-link"><div className="public-course-cover">{c.coverUrl && !failed ? <>{/* eslint-disable-next-line @next/next/no-img-element */}
<img src={c.coverUrl} alt="" loading="lazy" onError={() => setFailed(true)} /></> : <div className="public-course-art"><span>APPRENDIMY / COMMUNITY</span><strong>{c.title}</strong><i /></div>}<span className="public-course-lessons">{c.lessonCount} {c.lessonCount === 1 ? "lezione" : "lezioni"}</span></div><h3>{c.title}</h3></Link><div className="public-course-meta"><span><i>{c.author.slice(0, 1).toUpperCase()}</i>{c.author}</span><button aria-label={`${c.voted ? "Rimuovi voto a" : "Vota"} ${c.title}`} aria-pressed={c.voted} onClick={onVote}><ArrowUp size={14} />{c.voteScore}</button></div></article>;
}
