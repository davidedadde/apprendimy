"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Search, ShieldBan, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type UserRow = {
  id: string;
  email: string;
  name: string | null;
  role: string;
  bannedAt: string | null;
  banReason: string | null;
  createdAt: string;
  courses: number;
  lessons: number;
};

export function AdminUsers() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [q, setQ] = useState(searchParams.get("q") || "");
  const [status, setStatus] = useState(searchParams.get("status") || "all");
  const [page, setPage] = useState(Number(searchParams.get("page")) || 1);
  const [rows, setRows] = useState<UserRow[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        q,
        status,
        page: String(page),
      });
      const res = await fetch(`/api/admin/users?${params}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Errore");
      setRows(data.users || []);
      setTotal(data.total || 0);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Errore");
    } finally {
      setLoading(false);
    }
  }, [q, status, page]);

  useEffect(() => {
    void load();
  }, [load]);

  async function ban(id: string) {
    const reason = window.prompt("Motivo del ban (opzionale):") ?? undefined;
    if (reason === null) return;
    setBusyId(id);
    try {
      const res = await fetch(`/api/admin/users/${id}/ban`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Ban fallito");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Ban fallito");
    } finally {
      setBusyId(null);
    }
  }

  async function unban(id: string) {
    setBusyId(id);
    try {
      const res = await fetch(`/api/admin/users/${id}/unban`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Unban fallito");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unban fallito");
    } finally {
      setBusyId(null);
    }
  }

  const pages = Math.max(1, Math.ceil(total / 30));

  return (
    <div>
      <header className="admin-header">
        <div>
          <p className="admin-eyebrow">Gestione account</p>
          <h1>Utenti</h1>
          <p className="admin-header-sub">
            Cerca, filtra e modera gli account. Il ban è soft: i dati restano,
            il login viene bloccato.
          </p>
        </div>
        <p className="admin-meta">{total.toLocaleString("it-IT")} account</p>
      </header>

      <div className="admin-toolbar">
        <label className="studio-search">
          <Search size={15} />
          <input
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
            placeholder="Cerca email o nome"
            aria-label="Cerca utenti"
          />
        </label>
        <div className="app-segmented" aria-label="Filtra stato">
          {(
            [
              ["all", "Tutti"],
              ["active", "Attivi"],
              ["banned", "Bannati"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              aria-pressed={status === id}
              onClick={() => {
                setStatus(id);
                setPage(1);
                router.replace(
                  id === "all" ? "/superadmin/users" : `/superadmin/users?status=${id}`
                );
              }}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <p className="mb-4 text-sm text-red-300" role="alert">
          {error}
        </p>
      )}

      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Utente</th>
              <th>Ruolo</th>
              <th>Corsi</th>
              <th>Lezioni</th>
              <th>Stato</th>
              <th>Iscritto</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={7}>
                  <div className="app-skeleton h-10 rounded-xl" />
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={7} className="text-zinc-500">
                  Nessun utente trovato.
                </td>
              </tr>
            ) : (
              rows.map((u) => (
                <tr key={u.id} className={cn(u.bannedAt && "is-banned")}>
                  <td>
                    <Link href={`/superadmin/users/${u.id}`} className="admin-user-link">
                      <strong>{u.name || "—"}</strong>
                      <span>{u.email}</span>
                    </Link>
                  </td>
                  <td>
                    <span
                      className={cn(
                        "admin-pill",
                        u.role === "superadmin" && "admin-pill-accent"
                      )}
                    >
                      {u.role}
                    </span>
                  </td>
                  <td className="tabular-nums">{u.courses}</td>
                  <td className="tabular-nums">{u.lessons}</td>
                  <td>
                    {u.bannedAt ? (
                      <span className="admin-pill admin-pill-danger">Ban</span>
                    ) : (
                      <span className="admin-pill">Attivo</span>
                    )}
                  </td>
                  <td className="text-zinc-500">
                    {new Date(u.createdAt).toLocaleDateString("it-IT")}
                  </td>
                  <td className="admin-actions">
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => router.push(`/superadmin/users/${u.id}`)}
                    >
                      Dettaglio
                    </Button>
                    {u.bannedAt ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        disabled={busyId === u.id}
                        onClick={() => void unban(u.id)}
                      >
                        <ShieldCheck className="h-3.5 w-3.5" />
                        Sban
                      </Button>
                    ) : (
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        disabled={busyId === u.id}
                        onClick={() => void ban(u.id)}
                      >
                        <ShieldBan className="h-3.5 w-3.5" />
                        Ban
                      </Button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {pages > 1 && (
        <div className="admin-pager">
          <Button
            type="button"
            size="sm"
            variant="ghost"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
          >
            Precedente
          </Button>
          <span>
            {page} / {pages}
          </span>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            disabled={page >= pages}
            onClick={() => setPage((p) => p + 1)}
          >
            Successiva
          </Button>
        </div>
      )}
    </div>
  );
}
