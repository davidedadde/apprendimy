"use client";
import { Check, Loader2, AudioLines, AlertCircle } from "lucide-react";
import { ARTIFACT_STEPS, type ArtifactProgress } from "@/lib/media/artifact-progress";
import { cn } from "@/lib/utils";

export function TranscriptionTimeline({ progress, kind = "media", error, className }: { progress: ArtifactProgress | null | undefined; kind?: "youtube" | "media"; error?: string | null; className?: string }) {
  const failed = progress?.stage === "failed" || Boolean(error);
  const done = progress?.stage === "done" && !failed;
  const stages = kind === "youtube" ? ["captions", "summarize", "done"] : ["fetch", "transcribe", "align", "summarize", "done"];
  const steps = ARTIFACT_STEPS.filter(s => stages.includes(s.stage));
  const active = Math.max(0, stages.indexOf(progress?.stage || "queued"));
  const percent = done ? 100 : Math.max(0, Math.min(99, progress?.percent ?? 0));
  const eta = progress?.etaSeconds;
  const estimate = eta == null ? "Stima in preparazione" : eta <= 5 ? "Quasi pronto" : eta < 60 ? `Circa ${Math.ceil(eta / 5) * 5} secondi` : `Circa ${Math.ceil(eta / 60)} minuti`;
  return <section className={cn("transcription-progress", className)} aria-label="Preparazione materiali">
    <div className="transcription-progress-heading"><span className="transcription-symbol">{failed ? <AlertCircle size={23} /> : done ? <Check size={23} /> : <AudioLines size={23} />}</span><div><h3>{failed ? "Serve un altro tentativo." : done ? "Tutto pronto per studiare." : "Diamo forma alla tua lezione."}</h3><p>{failed ? "Non siamo riusciti a completare i materiali." : done ? "Trascrizione e riassunto sono disponibili." : "Puoi continuare a guardare il video mentre prepariamo i materiali."}</p></div></div>
    <div className="transcription-progress-meta" role="status"><span>{failed ? "Elaborazione interrotta" : done ? "Completato" : progress?.label || "Preparazione"}</span><strong>{Math.round(percent)}%</strong></div>
    <div className="transcription-progress-track" role="progressbar" aria-label="Avanzamento preparazione" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(percent)}><div style={{ width: `${percent}%` }} data-error={failed} /></div>
    <ol className="transcription-steps">{steps.map((s, i) => <li key={s.stage} data-state={done || i < active ? "done" : i === active ? "active" : "pending"}><span>{done || i < active ? <Check size={13} /> : i === active && !failed ? <Loader2 size={13} className="animate-spin" /> : i + 1}</span><p>{s.label}</p></li>)}</ol>
    {failed ? <p className="transcription-progress-detail" role="alert">{error || progress?.detail || "Riprova tra qualche istante."}</p> : !done && <p className="transcription-progress-detail">{estimate}. La durata può variare in base al video e alla disponibilità del servizio.</p>}
  </section>;
}
