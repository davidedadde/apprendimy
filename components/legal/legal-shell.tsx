import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { BrandMark } from "@/components/brand-mark";
import { LandingFooter } from "@/components/landing/landing-nav";
import type { LegalPage } from "@/lib/legal/pages";
import { LEGAL, LEGAL_PAGES } from "@/lib/legal/pages";
import "@/components/landing/landing.css";

export function LegalShell({
  page,
  children,
}: {
  page: LegalPage;
  children: ReactNode;
}) {
  return (
    <div className="landing legal-doc">
      <a className="landing-skip" href="#legal-main">
        Vai al contenuto
      </a>
      <header className="legal-doc-nav">
        <div className="legal-doc-nav-inner landing-container">
          <BrandMark size="sm" />
          <nav aria-label="Pagine legali">
            {LEGAL_PAGES.map((p) => (
              <Link
                key={p.slug}
                href={`/legal/${p.slug}`}
                aria-current={p.slug === page.slug ? "page" : undefined}
              >
                {p.navLabel}
              </Link>
            ))}
          </nav>
          <Link href="/signup" className="landing-button landing-button-small">
            Inizia gratis <ArrowUpRight size={15} />
          </Link>
        </div>
      </header>

      <main id="legal-main" className="landing-container legal-doc-main">
        <Link href="/" className="legal-doc-back">
          <ArrowLeft size={16} />
          Torna alla home
        </Link>

        <header className="legal-doc-hero">
          <p className="legal-doc-eyebrow">{page.eyebrow}</p>
          <h1>{page.title}</h1>
          <p className="legal-doc-lead">{page.description}</p>
          <p className="legal-doc-meta">
            Aggiornato il {LEGAL.lastUpdated}
            <time dateTime={LEGAL.lastUpdatedIso} className="sr-only">
              {LEGAL.lastUpdatedIso}
            </time>
          </p>
        </header>

        <div className="legal-doc-layout">
          <aside className="legal-doc-toc" aria-label="Indice">
            <p>In questa pagina</p>
            <ol>
              {page.sections.map((s) => (
                <li key={s.heading}>
                  <a href={`#${slugify(s.heading)}`}>{s.heading}</a>
                </li>
              ))}
            </ol>
          </aside>
          <article className="legal-doc-body">{children}</article>
        </div>
      </main>

      <LandingFooter />
    </div>
  );
}

export function LegalArticle({ page }: { page: LegalPage }) {
  return (
    <>
      {page.sections.map((section) => (
        <section key={section.heading} id={slugify(section.heading)}>
          <h2>{section.heading}</h2>
          {section.paragraphs?.map((p) => (
            <p key={p.slice(0, 48)}>{p}</p>
          ))}
          {section.bullets?.length ? (
            <ul>
              {section.bullets.map((b) => (
                <li key={b}>{b}</li>
              ))}
            </ul>
          ) : null}
        </section>
      ))}
    </>
  );
}

function slugify(s: string) {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80);
}
