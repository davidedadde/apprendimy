"use client";

import { useEffect, useState } from "react";
import {
  BarChart3,
  Bookmark,
  CheckCircle2,
  Eye,
  FileText,
  Share2,
  ThumbsUp,
  Users,
} from "lucide-react";
import { DialogSurface } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type StatsPayload = {
  summary: {
    saves: number;
    visits: number;
    learners: number;
    shares: number;
    votes: number;
    voteScore: number;
    notes: number;
    noteTakers: number;
    episodeViews: number;
    episodeCompletions: number;
    lessons: number;
  };
  episodes: {
    id: string;
    title: string;
    sortOrder: number;
    type: string;
    viewers: number;
    completed: number;
    avgPercent: number;
    notes: number;
  }[];
};

function fmt(n: number) {
  return new Intl.NumberFormat("it-IT").format(n);
}

export function CourseStatsButton({
  enrollmentId,
  className,
}: {
  enrollmentId: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button
        type="button"
        size="lg"
        variant="secondary"
        className={className}
        onClick={() => setOpen(true)}
      >
        <BarChart3 className="h-4 w-4" />
        Statistiche
      </Button>
      <CourseStatsDialog
        enrollmentId={enrollmentId}
        open={open}
        onClose={() => setOpen(false)}
      />
    </>
  );
}

function CourseStatsDialog({
  enrollmentId,
  open,
  onClose,
}: {
  enrollmentId: string;
  open: boolean;
  onClose: () => void;
}) {
  const [data, setData] = useState<StatsPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    setError(null);
    void fetch(`/api/courses/${enrollmentId}/stats`)
      .then(async (r) => {
        const j = await r.json();
        if (!r.ok) throw new Error(j.error || "Errore");
        setData(j);
      })
      .catch((e) =>
        setError(e instanceof Error ? e.message : "Caricamento fallito")
      )
      .finally(() => setLoading(false));
  }, [open, enrollmentId]);

  const summary = data?.summary;
  const maxViewers = Math.max(
    1,
    ...(data?.episodes.map((e) => e.viewers) || [1])
  );

  return (
    <DialogSurface
      open={open}
      onClose={onClose}
      title="Statistiche del percorso"
      description="Solo metriche aggregate: nessun contenuto di appunti né dati personali."
      className="course-stats-dialog"
      busy={loading}
    >
      {error && (
        <p className="mb-4 text-sm text-red-300" role="alert">
          {error}
        </p>
      )}

      {loading && !data ? (
        <div className="space-y-3">
          <div className="grid gap-2 sm:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="app-skeleton h-24 rounded-2xl" />
            ))}
          </div>
          <div className="grid gap-2 sm:grid-cols-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="app-skeleton h-20 rounded-2xl" />
            ))}
          </div>
        </div>
      ) : summary ? (
        <>
          <div className="course-stats-hero">
            <div className="course-stats-hero-item">
              <span>Salvataggi</span>
              <strong>{fmt(summary.saves)}</strong>
              <p>Aggiunti in library</p>
            </div>
            <div className="course-stats-hero-item">
              <span>Studenti attivi</span>
              <strong>{fmt(summary.learners)}</strong>
              <p>Almeno una lezione avviata</p>
            </div>
            <div className="course-stats-hero-item">
              <span>Visite hub</span>
              <strong>{fmt(summary.visits)}</strong>
              <p>Persone uniche sul corso</p>
            </div>
          </div>

          <div className="course-stats-grid">
            <StatCard
              icon={CheckCircle2}
              label="Completamenti"
              value={summary.episodeCompletions}
              hint="Somma episodi"
            />
            <StatCard
              icon={Eye}
              label="Visual lezioni"
              value={summary.episodeViews}
              hint={`${fmt(summary.lessons)} episodi`}
            />
            <StatCard
              icon={FileText}
              label="Appunti"
              value={summary.notes}
              hint={`${fmt(summary.noteTakers)} autori`}
            />
            <StatCard
              icon={ThumbsUp}
              label="Upvote"
              value={summary.votes}
              hint={`score ${fmt(summary.voteScore)}`}
            />
            <StatCard
              icon={Share2}
              label="Condivisioni"
              value={summary.shares}
              hint="Inviti privati"
            />
            <StatCard
              icon={Bookmark}
              label="Salvataggi"
              value={summary.saves}
              hint="Clone in library"
            />
            <StatCard
              icon={Users}
              label="Reach"
              value={Math.max(summary.visits, summary.learners)}
              hint="Visite o studenti"
            />
            <StatCard
              icon={BarChart3}
              label="Media visual"
              value={
                summary.lessons
                  ? Math.round(summary.episodeViews / summary.lessons)
                  : 0
              }
              hint="Per episodio"
            />
          </div>

          <div className="course-stats-episodes">
            <h3>Per episodio</h3>
            <p>
              Visualizzazioni relative, completamenti, progresso medio e
              appunti.
            </p>

            {data!.episodes.length === 0 ? (
              <p className="mt-4 text-sm text-zinc-500">
                Nessuna lezione in questo percorso.
              </p>
            ) : (
              <ul className="mt-4 space-y-2.5">
                {data!.episodes.map((ep, i) => (
                  <li key={ep.id} className="course-stats-episode">
                    <p className="truncate text-[13px] font-medium text-zinc-100">
                      <span className="mr-2 font-mono text-[11px] text-zinc-600">
                        {String(i + 1).padStart(2, "0")}
                      </span>
                      {ep.title}
                    </p>
                    <div className="course-stats-ep-meta">
                      <span className="course-stats-ep-chip">
                        <Eye size={11} /> {fmt(ep.viewers)} visual
                      </span>
                      <span className="course-stats-ep-chip">
                        <CheckCircle2 size={11} /> {fmt(ep.completed)} fatti
                      </span>
                      <span className="course-stats-ep-chip">
                        {ep.avgPercent}% medio
                      </span>
                      <span className="course-stats-ep-chip">
                        <FileText size={11} /> {fmt(ep.notes)} appunti
                      </span>
                    </div>
                    <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                      <div
                        className={cn(
                          "h-full rounded-full bg-accent transition-all duration-500",
                          ep.viewers === 0 && "opacity-0"
                        )}
                        style={{
                          width: `${Math.round((ep.viewers / maxViewers) * 100)}%`,
                        }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      ) : null}

      <div className="mt-6 flex justify-end">
        <Button type="button" variant="ghost" onClick={onClose}>
          Chiudi
        </Button>
      </div>
    </DialogSurface>
  );
}

function StatCard({
  icon: Icon,
  label,
  value,
  hint,
}: {
  icon: typeof Eye;
  label: string;
  value: number;
  hint: string;
}) {
  return (
    <div className="course-stats-card">
      <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.12em] text-zinc-500">
        <Icon size={13} strokeWidth={1.75} />
        {label}
      </div>
      <p className="mt-2 text-2xl font-semibold tabular-nums tracking-tight text-white">
        {fmt(value)}
      </p>
      <p className="mt-1 text-[11px] text-zinc-600">{hint}</p>
    </div>
  );
}

/** Fire-and-forget visit ping for non-owners. */
export function trackCourseVisit(enrollmentId: string) {
  void fetch(`/api/courses/${enrollmentId}/visit`, { method: "POST" }).catch(
    () => null
  );
}
