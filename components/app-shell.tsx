"use client";

import dynamic from "next/dynamic";
import { Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowUpRight,
  BookOpen,
  Compass,
  FileStack,
  FileText,
  MessageSquare,
  Plus,
  Search,
  Settings,
  UserRound,
} from "lucide-react";
import { DialogSurface } from "@/components/ui/dialog";
import { BrandMark } from "@/components/brand-mark";

const PathWizard = dynamic(
  () => import("@/components/path-wizard").then((m) => m.PathWizard),
  { ssr: false }
);
const TutorDock = dynamic(
  () => import("@/components/tutor-dock").then((m) => m.TutorDock),
  { ssr: false }
);

type ShellUser = { id: string; name: string | null; email: string };
type SearchHit = { id: string; title: string; summary: string | null };

export function AppShell({
  user,
  children,
}: {
  user: ShellUser | null;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [spotlightOpen, setSpotlightOpen] = useState(false);
  const [newOpen, setNewOpen] = useState(false);
  const [plans, setPlans] = useState<SearchHit[]>([]);
  const [searchStatus, setSearchStatus] = useState<"idle" | "loading" | "ready" | "error">(
    "idle"
  );
  const plansLoaded = useRef(false);

  useEffect(() => {
    if (!spotlightOpen || plansLoaded.current) return;
    const controller = new AbortController();
    setSearchStatus("loading");
    fetch("/api/search/plans", { signal: controller.signal })
      .then(async (r) => {
        if (!r.ok) throw new Error();
        const data = await r.json();
        setPlans(data.plans || []);
        setSearchStatus("ready");
        plansLoaded.current = true;
      })
      .catch(() => {
        if (!controller.signal.aborted) setSearchStatus("error");
      });
    return () => controller.abort();
  }, [spotlightOpen]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSpotlightOpen((v) => !v);
      }
    };
    const open = () => setNewOpen(true);
    window.addEventListener("keydown", key);
    window.addEventListener("apprendimy:new-path", open);
    return () => {
      window.removeEventListener("keydown", key);
      window.removeEventListener("apprendimy:new-path", open);
    };
  }, []);

  const name =
    user?.name?.trim().split(/\s+/)[0] ||
    user?.email.split("@")[0] ||
    "Profilo";
  const tutor = pathname.startsWith("/tutor");
  const explore = pathname.startsWith("/explore");
  const dispensa = pathname.startsWith("/dispensa");
  const docs = pathname.startsWith("/docs");
  const docEditor = /^\/docs\/[^/]+\/?$/.test(pathname);
  const settings = pathname.startsWith("/settings");
  const studio = !tutor && !explore && !dispensa && !docs && !settings;

  return (
    <div className="app-workspace">
      <a href="#main-content" className="app-skip-link">
        Vai al contenuto
      </a>
      <header className="app-topbar">
        <div className="app-topbar-inner">
          <BrandMark size="sm" href="/dashboard" />
          <nav className="app-primary-nav" aria-label="Navigazione principale">
            <Link href="/dashboard" aria-current={studio ? "page" : undefined}>
              Studio
            </Link>
            <Link href="/docs" aria-current={docs ? "page" : undefined}>
              Docs
            </Link>
            <Link href="/dispensa" aria-current={dispensa ? "page" : undefined}>
              Dispensa
            </Link>
            <Link href="/explore" aria-current={explore ? "page" : undefined}>
              Esplora
            </Link>
          </nav>
          <div className="app-topbar-actions">
            <button
              className="app-search-trigger"
              onClick={() => setSpotlightOpen(true)}
              aria-label="Cerca corsi e azioni"
              aria-keyshortcuts="Meta+K Control+K"
            >
              <Search size={16} />
              <span>Cerca</span>
              <kbd>⌘ K</kbd>
            </button>
            <Link
              href="/settings"
              className="app-profile-link"
              aria-label={`Impostazioni di ${name}`}
              aria-current={settings ? "page" : undefined}
            >
              <span className="app-avatar">{name.slice(0, 1).toUpperCase()}</span>
              <span>{name}</span>
            </Link>
          </div>
        </div>
      </header>
      <main id="main-content" className={tutor ? "app-content-tutor" : docEditor ? "app-content-doc-editor" : "app-content"}>
        {children}
      </main>
      {!tutor && (
        <nav className="app-mobile-nav" aria-label="Navigazione mobile">
          <Link href="/dashboard" aria-current={studio ? "page" : undefined}>
            <BookOpen size={19} />
            Studio
          </Link>
          <Link href="/docs" aria-current={docs ? "page" : undefined}>
            <FileText size={19} />
            Docs
          </Link>
          <Link href="/explore" aria-current={explore ? "page" : undefined}>
            <Compass size={19} />
            Esplora
          </Link>
          <button onClick={() => setNewOpen(true)}>
            <Plus size={19} />
            Nuovo
          </button>
          <Link href="/settings" aria-current={settings ? "page" : undefined}>
            <UserRound size={19} />
            Profilo
          </Link>
        </nav>
      )}
      <Suspense fallback={null}>
        <TutorDock />
      </Suspense>
      <Spotlight
        open={spotlightOpen}
        onClose={() => setSpotlightOpen(false)}
        plans={plans}
        status={searchStatus}
        onNew={() => {
          setSpotlightOpen(false);
          setNewOpen(true);
        }}
        onNavigate={(href) => {
          setSpotlightOpen(false);
          router.push(href);
        }}
        onTutor={() => {
          setSpotlightOpen(false);
          if (!tutor) window.dispatchEvent(new Event("apprendimy:open-tutor"));
        }}
      />
      {newOpen ? (
        <PathWizard open={newOpen} onClose={() => setNewOpen(false)} />
      ) : null}
    </div>
  );
}

function Spotlight({
  open,
  onClose,
  plans,
  status,
  onNew,
  onNavigate,
  onTutor,
}: {
  open: boolean;
  onClose: () => void;
  plans: SearchHit[];
  status: string;
  onNew: () => void;
  onNavigate: (href: string) => void;
  onTutor: () => void;
}) {
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (open) {
      setQuery("");
      setActive(0);
    }
  }, [open]);
  const results = useMemo(() => {
    const q = query.trim().toLocaleLowerCase("it");
    const actions = [
      {
        id: "new",
        label: "Nuovo percorso",
        detail: "Con l’AI o su misura",
        icon: Plus,
        run: onNew,
      },
      {
        id: "dispensa",
        label: "Apri la dispensa",
        detail: "PDF, schede e manuali",
        icon: FileStack,
        run: () => onNavigate("/dispensa"),
      },
      {
        id: "docs",
        label: "Apri Docs",
        detail: "Il tuo workspace di scrittura",
        icon: FileText,
        run: () => onNavigate("/docs"),
      },
      {
        id: "explore",
        label: "Esplora la community",
        detail: "Scopri qualcosa di nuovo",
        icon: Compass,
        run: () => onNavigate("/explore"),
      },
      {
        id: "tutor",
        label: "Apri il tutor",
        detail: "Uno spazio per le tue domande",
        icon: MessageSquare,
        run: onTutor,
      },
      {
        id: "settings",
        label: "Impostazioni",
        detail: "Profilo e preferenze",
        icon: Settings,
        run: () => onNavigate("/settings"),
      },
    ];
    return [
      ...plans
        .filter(
          (p) =>
            !q ||
            `${p.title} ${p.summary || ""}`.toLocaleLowerCase("it").includes(q)
        )
        .slice(0, 6)
        .map((p) => ({
          id: p.id,
          label: p.title,
          detail: "Nel tuo studio",
          icon: BookOpen,
          run: () => onNavigate(`/study/${p.id}`),
        })),
      ...actions.filter(
        (a) =>
          !q ||
          `${a.label} ${a.detail}`.toLocaleLowerCase("it").includes(q)
      ),
    ];
  }, [query, plans, onNew, onNavigate, onTutor]);
  useEffect(() => {
    document
      .getElementById(`search-option-${active}`)
      ?.scrollIntoView({ block: "nearest" });
  }, [active]);
  return (
    <DialogSurface
      open={open}
      onClose={onClose}
      title="Cerca nel tuo studio"
      hideHeader
      initialFocus={input}
      className="app-spotlight"
    >
      <div className="spotlight-input">
        <Search size={20} />
        <input
          ref={input}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
          }}
          role="combobox"
          aria-label="Cerca corsi e azioni"
          aria-expanded="true"
          aria-controls="search-results"
          aria-autocomplete="list"
          aria-activedescendant={
            results[active] ? `search-option-${active}` : undefined
          }
          placeholder="Dove vuoi andare?"
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return;
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              e.preventDefault();
              setActive((i) =>
                results.length
                  ? (i + (e.key === "ArrowDown" ? 1 : -1) + results.length) %
                    results.length
                  : 0
              );
            }
            if (e.key === "Enter" && results[active]) {
              e.preventDefault();
              results[active].run();
            }
          }}
        />
      </div>
      <div
        className="spotlight-results"
        id="search-results"
        role="listbox"
        aria-label="Risultati"
      >
        {results.map((r, i) => (
          <div
            role="option"
            aria-selected={i === active}
            id={`search-option-${i}`}
            key={r.id}
            className="spotlight-result"
            onMouseMove={() => setActive(i)}
            onClick={r.run}
          >
            <span className="spotlight-result-icon">
              <r.icon size={18} />
            </span>
            <span>
              <strong>{r.label}</strong>
              <small>{r.detail}</small>
            </span>
            <ArrowUpRight size={16} />
          </div>
        ))}
      </div>
      {!results.length && (
        <div className="app-empty">
          <Search size={26} />
          <p>Nessun risultato per “{query}”.</p>
          <span>Prova con il titolo di un corso o un’altra parola.</span>
        </div>
      )}
      <div className="spotlight-footer">
        <span>
          {status === "loading"
            ? "Caricamento dei tuoi corsi…"
            : status === "error"
              ? "Corsi non disponibili. Puoi usare le azioni rapide."
              : "Corsi e azioni, a portata di tastiera."}
        </span>
        <span>
          <kbd>↑ ↓</kbd> scegli <kbd>↵</kbd> apri
        </span>
      </div>
    </DialogSurface>
  );
}
