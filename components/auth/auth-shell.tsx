"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { BrandMark } from "@/components/brand-mark";
import { AuthPreview } from "@/components/auth/auth-preview";
import "./auth.css";

export function AuthShell({
  mode,
  eyebrow,
  title,
  subtitle,
  children,
  footer,
}: {
  mode: "login" | "signup";
  eyebrow: string;
  title: string;
  subtitle: string;
  children: ReactNode;
  footer: ReactNode;
}) {
  return (
    <div className="auth-shell" data-auth-mode={mode}>
      <a className="auth-skip" href="#auth-form">
        Vai al form
      </a>

      <main className="auth-form-pane">
        <div className="auth-form-inner">
          <div className="auth-form-top">
            <BrandMark size="sm" />
            <Link href="/" className="auth-back">
              Torna alla home
            </Link>
          </div>

          <header className="auth-form-header" id="auth-form" tabIndex={-1}>
            <p className="auth-eyebrow">{eyebrow}</p>
            <h1>{title}</h1>
            <p className="auth-subtitle">{subtitle}</p>
          </header>

          <div className="auth-form-body">{children}</div>

          <div className="auth-form-footer">{footer}</div>

          <p className="auth-legal">
            Continuando accetti i{" "}
            <Link href="/legal/termini">Termini</Link> e l’
            <Link href="/legal/privacy">Informativa privacy</Link>.
          </p>
        </div>
      </main>

      <AuthPreview mode={mode} />
    </div>
  );
}
