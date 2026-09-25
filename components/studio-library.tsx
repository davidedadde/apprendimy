"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, BookOpen, Compass, LayoutGrid, List, Search, X } from "lucide-react";
import { DashboardCourseCard } from "./dashboard-course-card";
import { NewPathButton } from "./new-path-button";
import { buttonVariants } from "./ui/button";

type Course = { id: string; title: string; summary: string | null; coverUrl: string | null };
export function StudioLibrary({ courses, name, failed }: { courses: Course[]; name: string; failed: boolean }) {
  const [query, setQuery] = useState("");
  const [view, setView] = useState<"grid" | "list">("grid");
  const [sort, setSort] = useState("recent");
  const visible = useMemo(() => {
    const rows = courses.filter(c => c.title.toLocaleLowerCase("it").includes(query.toLocaleLowerCase("it")));
    return sort === "title" ? rows.sort((a, b) => a.title.localeCompare(b.title, "it")) : rows;
  }, [courses, query, sort]);
  return <div className="studio-library app-enter">
    <div className="app-page-heading"><div><p className="app-kicker">IL TUO SPAZIO, IL TUO RITMO</p><h1 className="app-page-title">Bentornato{name ? `, ${name}` : ""}.</h1><p className="app-page-description">Una nuova curiosità. Un passo avanti.</p></div><NewPathButton size="lg" /></div>
    {failed ? <div className="studio-empty"><BookOpen size={32} /><h2>Il tuo studio non è disponibile.</h2><p>Non siamo riusciti a caricare i percorsi. Ricarica la pagina per riprovare.</p><button className={buttonVariants()} onClick={() => window.location.reload()}>Riprova</button></div> : courses.length ? <>
      <div className="studio-toolbar"><div className="studio-section-title"><h2>I tuoi percorsi</h2><span>{courses.length}</span></div><div className="studio-tools"><label className="studio-search"><Search size={15} /><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Cerca nei tuoi percorsi" aria-label="Cerca nei tuoi percorsi" />{query && <button aria-label="Cancella ricerca" onClick={() => setQuery("")}><X size={14} /></button>}</label><select aria-label="Ordina percorsi" value={sort} onChange={e => setSort(e.target.value)}><option value="recent">Più recenti</option><option value="title">Titolo A–Z</option></select><div className="app-segmented"><button aria-label="Vista griglia" aria-pressed={view === "grid"} onClick={() => setView("grid")}><LayoutGrid size={16} /></button><button aria-label="Vista elenco" aria-pressed={view === "list"} onClick={() => setView("list")}><List size={17} /></button></div></div></div>
      {visible.length ? <ul className={`studio-course-${view}`}>{visible.map(c => <li key={c.id}><DashboardCourseCard {...c} /></li>)}</ul> : <div className="app-empty py-20"><Search size={26} /><p>Nessun percorso corrisponde a “{query}”.</p><button onClick={() => setQuery("")}>Mostra tutti i percorsi</button></div>}
      <Link className="studio-explore-link" href="/explore"><span><Compass size={20} /><span>La prossima idea potrebbe arrivare dalla community.</span></span><span>Esplora <ArrowUpRight size={17} /></span></Link>
    </> : <div className="studio-first-path">
      <div className="studio-first-copy"><span className="studio-intro-number">01 / IL PRIMO PASSO</span><h2>Tutto inizia<br />da una curiosità.</h2><p>Scegli cosa vuoi imparare. Costruiamo un percorso con risorse gratuite, oppure raccogli qui le lezioni che hai già trovato.</p><NewPathButton size="lg" /><Link href="/explore">Oppure lasciati ispirare dalla community <ArrowUpRight size={16} /></Link></div>
      <div className="studio-first-art" aria-hidden="true"><div className="studio-orbit" /><div className="studio-art-card"><span>IL TUO PROSSIMO CAPITOLO</span><BookOpen size={44} strokeWidth={1} /><strong>Non smettere<br />di chiederti<br /><em>come.</em></strong><span>Apprendimy / Studio</span></div><div className="studio-art-note">Un passo alla volta.<br /><span>Al ritmo che scegli tu.</span></div></div>
    </div>}
  </div>;
}
