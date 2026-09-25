"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ShieldBan, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";

type Detail = {
  user: {
    id: string;
    email: string;
    name: string | null;
    role: string;
    bannedAt: string | null;
    banReason: string | null;
    createdAt: string;
    updatedAt: string;
  };
  stats: {
    courses: number;
    publicCourses: number;
    lessons: number;
    artifacts: number;
    notes: number;
    tutorThreads: number;
    completedLessons: number;
    ai: {
      requests: number;
      successes: number;
      failures: number;
      promptTokens: number;
      completionTokens: number;
    };
  };
  recentCourses: {
    id: string;
    title: string;
    kind: string;
    visibility: string;
    createdAt: string;
  }[];
  storage: {
    connected: boolean;
    ok: boolean;
    provider: string | null;
    bucket: string | null;
    usedMb: number;
    quotaGb: number;
    objectCount: number;
    error: string | null;
  } | null;
};

export function AdminUserDetail({ userId }: { userId: string }) {
  const router = useRouter();
  const [data, setData] = useState<Detail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      const res = await fetch(`/api/admin/users/${userId}`);
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || "Errore");
      setData(j);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Errore");
    }
  }, [userId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function ban() {
    const reason = window.prompt("Motivo del ban (opzionale):");
    if (reason === null) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/users/${userId}/ban`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason }),
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || "Ban fallito");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Ban fallito");
    } finally {
      setBusy(false);
    }
  }

  async function unban() {
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/users/${userId}/unban`, {
        method: "POST",
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || "Unban fallito");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unban fallito");
    } finally {
      setBusy(false);
    }
  }

  if (error && !data) {
    return (
      <div className="admin-empty">
        <p role="alert">{error}</p>
        <Button type="button" variant="ghost" onClick={() => router.push("/superadmin/users")}>
          Torna agli utenti
        </Button>
      </div>
    );
  }

  if (!data) {
    return <div className="app-skeleton h-64 rounded-2xl" />;
  }

  const { user, stats, recentCourses, storage } = data;
  const statCards = [
    ["Corsi", stats.courses, `${stats.publicCourses} pubblici`],
    ["Lezioni", stats.lessons, `${stats.completedLessons} completate`],
    ["Artifact", stats.artifacts, "transcript / summary"],
    ["Note", stats.notes, "appunti lezione"],
    ["Tutor", stats.tutorThreads, "thread"],
    [
      "AI",
      stats.ai.requests,
      `${stats.ai.promptTokens + stats.ai.completionTokens} token`,
    ],
  ] as const;

  return (
    <div>
      <header className="admin-header">
        <div>
          <Link href="/superadmin/users" className="admin-back-inline">
            <ArrowLeft size={14} /> Utenti
          </Link>
          <h1>{user.name || user.email}</h1>
          <p className="admin-meta">{user.email}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {user.bannedAt ? (
            <Button
              type="button"
              variant="secondary"
              disabled={busy}
              onClick={() => void unban()}
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              Rimuovi ban
            </Button>
          ) : (
            <Button
              type="button"
              variant="secondary"
              disabled={busy}
              onClick={() => void ban()}
            >
              <ShieldBan className="h-3.5 w-3.5" />
              Ban
            </Button>
          )}
        </div>
      </header>

      {error && (
        <p className="mb-4 text-sm text-red-300" role="alert">
          {error}
        </p>
      )}

      <div className="admin-detail-meta">
        <span className="admin-pill admin-pill-accent">{user.role}</span>
        {user.bannedAt ? (
          <span className="admin-pill admin-pill-danger">
            Bannato · {user.banReason || "—"}
          </span>
        ) : (
          <span className="admin-pill">Attivo</span>
        )}
        <span className="text-zinc-500">
          Iscritto {new Date(user.createdAt).toLocaleString("it-IT")}
        </span>
      </div>

      <div className="admin-grid mt-6">
        {statCards.map(([label, value, hint]) => (
          <div key={label} className="admin-stat-card">
            <div className="admin-stat-top">
              <span>{label}</span>
            </div>
            <strong>{value}</strong>
            <p>{hint}</p>
          </div>
        ))}
      </div>

      <section className="admin-section">
        <h2>Storage privato</h2>
        {storage?.connected ? (
          <div className="admin-panel">
            <p>
              {storage.ok ? "Collegato" : "Errore"} · {storage.provider} ·{" "}
              <span className="font-mono">{storage.bucket}</span>
            </p>
            <p className="text-zinc-500">
              {storage.usedMb} MB / {storage.quotaGb} GB · {storage.objectCount}{" "}
              oggetti
            </p>
            {storage.error && (
              <p className="text-amber-300">{storage.error}</p>
            )}
          </div>
        ) : (
          <p className="text-zinc-500">Nessun R2/S3 collegato.</p>
        )}
      </section>

      <section className="admin-section">
        <h2>Corsi recenti</h2>
        {recentCourses.length ? (
          <ul className="admin-list">
            {recentCourses.map((c) => (
              <li key={c.id}>
                <Link href={`/study/${c.id}`}>{c.title}</Link>
                <span>
                  {c.kind} · {c.visibility}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-zinc-500">Nessun corso.</p>
        )}
      </section>
    </div>
  );
}
