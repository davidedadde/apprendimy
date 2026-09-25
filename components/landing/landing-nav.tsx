"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { motion, useScroll, useSpring } from "framer-motion";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Menu, Mail, X } from "lucide-react";
import { BrandMark } from "@/components/brand-mark";
import { LEGAL } from "@/lib/legal/pages";

const links = [
  { href: "#come-funziona", label: "Come funziona" },
  { href: "#lo-studio", label: "Lo studio" },
  { href: "#community", label: "Community" },
];

const FOOTER = {
  product: [
    { href: "/#come-funziona", label: "Come funziona" },
    { href: "/legal/funzionalita", label: "Funzionalità" },
    { href: "/#lo-studio", label: "Lo studio" },
    { href: "/#community", label: "Community" },
    { href: "/explore", label: "Esplora corsi" },
    { href: "/dispensa", label: "Dispensa" },
  ],
  account: [
    { href: "/signup", label: "Crea account" },
    { href: "/login", label: "Accedi" },
    { href: "/tutor", label: "Tutor AI" },
    { href: "/dashboard", label: "La tua area" },
  ],
  legal: [
    { href: "/legal/privacy", label: "Privacy" },
    { href: "/legal/cookie", label: "Cookie" },
    { href: "/legal/termini", label: "Termini e condizioni" },
    { href: "/legal/copyright", label: "Copyright" },
    { href: "/legal/dati", label: "Dati e GDPR" },
  ],
  company: [
    { href: "/legal/contatti", label: "Contatti" },
    { href: `mailto:${LEGAL.supportEmail}`, label: "Supporto" },
    { href: `mailto:${LEGAL.privacyEmail}`, label: "Privacy email" },
    { href: `mailto:${LEGAL.legalEmail}`, label: "Legale" },
  ],
} as const;

export function LandingNav() {
  const [active, setActive] = useState("");
  const { scrollYProgress } = useScroll();
  const progress = useSpring(scrollYProgress, { stiffness: 180, damping: 35 });
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) setActive(`#${entry.target.id}`);
        });
      },
      { rootMargin: "-15% 0px -60% 0px" }
    );
    links.forEach((link) => {
      const section = document.querySelector(link.href);
      if (section) observer.observe(section);
    });
    return () => observer.disconnect();
  }, []);
  const [open, setOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  return (
    <header
      className="landing-nav"
      onKeyDown={(event) => {
        if (event.key === "Escape" && open) {
          setOpen(false);
          menuButton.current?.focus();
        }
      }}
    >
      <motion.div
        className="landing-reading-progress"
        style={{ scaleX: progress }}
        aria-hidden="true"
      />
      <div className="landing-nav-inner">
        <BrandMark size="sm" />
        <nav className="landing-nav-links" aria-label="Navigazione principale">
          {links.map((link) => (
            <a
              key={link.href}
              href={link.href}
              aria-current={active === link.href ? "location" : undefined}
            >
              {link.label}
            </a>
          ))}
        </nav>
        <div className="landing-nav-actions">
          <Link href="/login" className="landing-login">
            Accedi
          </Link>
          <Link href="/signup" className="landing-button landing-button-small">
            Inizia gratis <ArrowUpRight size={15} />
          </Link>
          <button
            ref={menuButton}
            className="landing-menu-button"
            aria-label={open ? "Chiudi menu" : "Apri menu"}
            aria-expanded={open}
            aria-controls="landing-mobile-menu"
            onClick={() => setOpen(!open)}
          >
            {open ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>
      <nav
        id="landing-mobile-menu"
        className="landing-mobile-menu"
        aria-label="Navigazione mobile"
        hidden={!open}
      >
        {links.map((link) => (
          <a key={link.href} href={link.href} onClick={() => setOpen(false)}>
            {link.label}
            <ArrowUpRight size={16} />
          </a>
        ))}
        <Link href="/login">
          Accedi al tuo spazio <ArrowRight size={16} />
        </Link>
      </nav>
    </header>
  );
}

function FooterCol({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="landing-footer-col">
      <p className="landing-footer-col-title">{title}</p>
      <ul>{children}</ul>
    </div>
  );
}

function FooterLink({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) {
  const external = href.startsWith("mailto:") || href.startsWith("http");
  if (href.startsWith("#") || external) {
    return (
      <li>
        <a href={href}>{children}</a>
      </li>
    );
  }
  return (
    <li>
      <Link href={href}>{children}</Link>
    </li>
  );
}

export function LandingFooter() {
  const year = new Date().getFullYear();
  return (
    <footer className="landing-footer">
      <div className="landing-container">
        <div className="landing-footer-grid">
          <div className="landing-footer-brand">
            <BrandMark size="sm" />
            <p className="landing-footer-tagline">
              La curiosità merita spazio. Percorsi di studio, tutor AI e
              community — senza paywall sul nucleo.
            </p>
            <a
              className="landing-footer-mail"
              href={`mailto:${LEGAL.supportEmail}`}
            >
              <Mail size={15} />
              {LEGAL.supportEmail}
            </a>
            <Link
              href="/signup"
              className="landing-button landing-button-small landing-footer-cta"
            >
              Inizia gratis <ArrowUpRight size={15} />
            </Link>
          </div>

          <FooterCol title="Prodotto">
            {FOOTER.product.map((l) => (
              <FooterLink key={l.href + l.label} href={l.href}>
                {l.label}
              </FooterLink>
            ))}
          </FooterCol>

          <FooterCol title="Account">
            {FOOTER.account.map((l) => (
              <FooterLink key={l.href} href={l.href}>
                {l.label}
              </FooterLink>
            ))}
          </FooterCol>

          <FooterCol title="Legale">
            {FOOTER.legal.map((l) => (
              <FooterLink key={l.href} href={l.href}>
                {l.label}
              </FooterLink>
            ))}
          </FooterCol>

          <FooterCol title="Società">
            {FOOTER.company.map((l) => (
              <FooterLink key={l.href} href={l.href}>
                {l.label}
              </FooterLink>
            ))}
            <li className="landing-footer-dadde">
              <span>Un progetto {LEGAL.projectOf}</span>
            </li>
          </FooterCol>
        </div>

        <div className="landing-footer-bottom">
          <div className="landing-footer-copy">
            <span>
              © {year} {LEGAL.brand}. Tutti i diritti riservati.
            </span>
            <span className="landing-footer-sep" aria-hidden="true">
              ·
            </span>
            <span>Fatto per chi non smette di imparare.</span>
          </div>
          <nav
            className="landing-footer-legal-row"
            aria-label="Link legali rapidi"
          >
            <Link href="/legal/privacy">Privacy</Link>
            <Link href="/legal/cookie">Cookie</Link>
            <Link href="/legal/termini">Termini</Link>
            <Link href="/legal/copyright">Copyright</Link>
            <Link href="/legal/dati">Dati</Link>
            <Link href="/legal/contatti">Contatti</Link>
          </nav>
        </div>
      </div>
    </footer>
  );
}
