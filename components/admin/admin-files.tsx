"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Search, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";

type FileRow = {
  id: string;
  title: string;
  type: string;
  sourceUrl: string | null;
  coverUrl: string | null;
  youtubeId: string | null;
  createdAt: string;
  ownerId: string;
  ownerEmail: string;
  ownerName: string | null;
  courseId: string;
  courseTitle: string;
  artifactStatus: string | null;
  hasPrivateStorageUrl: boolean;
};

export function AdminFiles() {
  const [q, setQ] = useState("");
  const [kind, setKind] = useState("all");
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<FileRow[]>([]);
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
        kind,
        page: String(page),
      });
      const res = await fetch(`/api/admin/files?${params}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Errore");
      setRows(data.files || []);
      setTotal(data.total || 0);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Errore");
    } finally {
      setLoading(false);
    }
  }, [q, kind, page]);

  useEffect(() => {
    void load();
  }, [load]);

  async function removeLesson(id: string, title: string) {
    if (
      !window.confirm(
        `Eliminare la lezione “${title}”? Cascaderà su progressi, note e artifact.`
      )
    ) {
      return;
    }
    setBusyId(id);
    try {
      const res = await fetch(`/api/admin/lessons/${id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Eliminazione fallita");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Eliminazione fallita");
    } finally {
      setBusyId(null);
    }
  }

  const pages = Math.max(1, Math.ceil(total / 40));

  return (
    <div>
      <header className="admin-header">
        <div>
          <p className="admin-eyebrow">Moderazione media</p>
          <h1>File e lezioni</h1>
          <p className="admin-header-sub">
            Inventario delle lezioni con media collegato. Elimina solo se serve
            moderare contenuti abusivi.
          </p>
        </div>
        <p className="admin-meta">{total.toLocaleString("it-IT")} elementi</p>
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
            placeholder="Cerca titolo, corso, email owner"
            aria-label="Cerca file"
          />
        </label>
        <div className="app-segmented" aria-label="Tipo media">
          {(
            [
              ["all", "Tutti"],
              ["video", "Video"],
              ["doc", "Doc"],
              ["cover", "Con cover"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              aria-pressed={kind === id}
              onClick={() => {
                setKind(id);
                setPage(1);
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
              <th>Lezione</th>
              <th>Owner</th>
              <th>Tipo</th>
              <th>Artifact</th>
              <th>Storage</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={6}>
                  <div className="app-skeleton h-10 rounded-xl" />
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={6} className="text-zinc-500">
                  Nessun file trovato.
                </td>
              </tr>
            ) : (
              rows.map((f) => (
                <tr key={f.id}>
                  <td>
                    <div className="admin-user-link">
                      <strong>{f.title}</strong>
                      <Link href={`/study/${f.courseId}`}>{f.courseTitle}</Link>
                    </div>
                  </td>
                  <td>
                    <Link
                      href={`/superadmin/users/${f.ownerId}`}
                      className="admin-user-link"
                    >
                      <strong>{f.ownerName || "—"}</strong>
                      <span>{f.ownerEmail}</span>
                    </Link>
                  </td>
                  <td>
                    <span className="admin-pill">
                      {f.youtubeId ? "youtube" : f.type}
                    </span>
                  </td>
                  <td className="text-zinc-500">
                    {f.artifactStatus || "—"}
                  </td>
                  <td>
                    {f.hasPrivateStorageUrl ? (
                      <span className="admin-pill admin-pill-accent">R2/S3</span>
                    ) : (
                      <span className="admin-pill">Esterno</span>
                    )}
                  </td>
                  <td className="admin-actions">
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() =>
                        window.open(`/watch/${f.id}`, "_blank", "noreferrer")
                      }
                    >
                      Apri
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      disabled={busyId === f.id}
                      onClick={() => void removeLesson(f.id, f.title)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Elimina
                    </Button>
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
