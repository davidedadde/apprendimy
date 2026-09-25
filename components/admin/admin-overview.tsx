"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

type Overview = {
  users: { total: number; new7d: number; banned: number };
  courses: { total: number; public: number };
  lessons: number;
  artifacts: number;
  tutorThreads: number;
  ai: {
    requests: number;
    successes: number;
    failures: number;
    promptTokens: number;
    completionTokens: number;
  };
  estimatedMb: number;
};

function fmt(n: number) {
  return new Intl.NumberFormat("it-IT").format(n);
}

export function AdminOverview() {
  const [data, setData] = useState<Overview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);

  useEffect(() => {
    void fetch("/api/admin/overview")
      .then(async (r) => {
        const j = await r.json();
        if (!r.ok) throw new Error(j.error || "Errore");
        setData(j);
        setUpdatedAt(new Date());
      })
      .catch((e) =>
        setError(e instanceof Error ? e.message : "Caricamento fallito")
      );
  }, []);

  if (error) {
    return (
      <div className="admin-empty">
        <p role="alert">{error}</p>
      </div>
    );
  }

  if (!data) {
    return (
      <div>
        <header className="admin-header">
          <div>
            <p className="admin-eyebrow">Piattaforma</p>
            <h1>Overview</h1>
          </div>
        </header>
        <div className="admin-kpi">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="app-skeleton h-24" />
          ))}
        </div>
        <div className="admin-split">
          <div className="app-skeleton h-64 rounded-2xl" />
          <div className="app-skeleton h-64 rounded-2xl" />
        </div>
      </div>
    );
  }

  const aiTotal = Math.max(1, data.ai.successes + data.ai.failures);
  const successPct = Math.round((data.ai.successes / aiTotal) * 100);
  const failPct = 100 - successPct;

  const kpis = [
    {
      label: "Utenti",
      value: fmt(data.users.total),
      hint: `+${fmt(data.users.new7d)} ultimi 7 giorni`,
      href: "/superadmin/users",
    },
    {
      label: "Corsi",
      value: fmt(data.courses.total),
      hint: `${fmt(data.courses.public)} pubblici`,
      href: "/superadmin/users",
    },
    {
      label: "Lezioni",
      value: fmt(data.lessons),
      hint: `${fmt(data.artifacts)} artifact`,
      href: "/superadmin/files",
    },
    {
      label: "Richieste AI",
      value: fmt(data.ai.requests),
      hint: `${successPct}% successo`,
    },
  ];

  const contentRows = [
    {
      label: "Corsi pubblici",
      hint: "Visibili su Explore",
      value: fmt(data.courses.public),
      href: "/superadmin/users",
    },
    {
      label: "Artifact AI",
      hint: "Transcript / riassunti generati",
      value: fmt(data.artifacts),
      href: "/superadmin/files",
    },
    {
      label: "Thread tutor",
      hint: "Conversazioni salvate",
      value: fmt(data.tutorThreads),
    },
    {
      label: "Utenti bannati",
      hint: "Soft ban · login bloccato",
      value: fmt(data.users.banned),
      href: "/superadmin/users?status=banned",
    },
    {
      label: "Storage stimato",
      hint: "Metadata piattaforma (non R2)",
      value: `${data.estimatedMb} MB`,
    },
  ];

  return (
    <div>
      <header className="admin-header">
        <div>
          <p className="admin-eyebrow">Piattaforma</p>
          <h1>Overview</h1>
          <p className="admin-header-sub">
            Stato operativo di utenti, contenuti e AI.
          </p>
        </div>
        {updatedAt && (
          <p className="admin-meta">
            Aggiornato{" "}
            {updatedAt.toLocaleTimeString("it-IT", {
              hour: "2-digit",
              minute: "2-digit",
            })}
          </p>
        )}
      </header>

      <div className="admin-kpi">
        {kpis.map((k) => {
          const body = (
            <>
              <div className="admin-kpi-label">{k.label}</div>
              <strong>{k.value}</strong>
              <p>{k.hint}</p>
            </>
          );
          return k.href ? (
            <Link key={k.label} href={k.href}>
              {body}
            </Link>
          ) : (
            <div key={k.label}>{body}</div>
          );
        })}
      </div>

      <div className="admin-split">
        <section className="admin-panel-box">
          <div className="admin-panel-head">
            <h2>Dettaglio contenuti</h2>
            <span>{fmt(data.courses.total + data.lessons)} elementi</span>
          </div>
          <div className="admin-metric-list">
            {contentRows.map((row) => {
              const inner = (
                <>
                  <div>
                    <span className="label">{row.label}</span>
                    <span className="hint">{row.hint}</span>
                  </div>
                  <strong>{row.value}</strong>
                </>
              );
              return row.href ? (
                <Link
                  key={row.label}
                  href={row.href}
                  className="admin-metric-row"
                >
                  {inner}
                </Link>
              ) : (
                <div key={row.label} className="admin-metric-row">
                  {inner}
                </div>
              );
            })}
          </div>
        </section>

        <section className="admin-panel-box">
          <div className="admin-panel-head">
            <h2>Salute AI</h2>
            <span>{fmt(data.ai.requests)} richieste</span>
          </div>
          <div className="admin-ai-body">
            <div className="admin-ai-rate">
              <strong>{successPct}%</strong>
              <span>tasso di successo</span>
            </div>
            <div className="admin-ai-bar" aria-hidden>
              <i className="ok" style={{ width: `${successPct}%` }} />
              <i className="fail" style={{ width: `${failPct}%` }} />
            </div>
            <div className="admin-ai-legend">
              <span>
                <b>{fmt(data.ai.successes)}</b> ok
              </span>
              <span>
                <b>{fmt(data.ai.failures)}</b> fail
              </span>
            </div>
            <div className="admin-ai-tokens">
              <div>
                <span>Token in</span>
                <strong>{fmt(data.ai.promptTokens)}</strong>
              </div>
              <div>
                <span>Token out</span>
                <strong>{fmt(data.ai.completionTokens)}</strong>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
