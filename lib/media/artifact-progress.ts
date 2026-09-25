import type { TranscriptCue } from "@/lib/types";

export type ArtifactStage =
  | "queued"
  | "fetch"
  | "captions"
  | "transcribe"
  | "align"
  | "summarize"
  | "done"
  | "failed";

export type ArtifactProgress = {
  stage: ArtifactStage;
  label: string;
  percent: number;
  /** Rough seconds remaining, null when unknown */
  etaSeconds: number | null;
  detail?: string | null;
  startedAt: string;
};

export const ARTIFACT_STEPS: {
  stage: ArtifactStage;
  label: string;
  weight: number;
}[] = [
  { stage: "fetch", label: "Scarico il media", weight: 12 },
  { stage: "captions", label: "Cerco caption", weight: 10 },
  { stage: "transcribe", label: "Trascrivo l'audio", weight: 48 },
  { stage: "align", label: "Allineo i tempi", weight: 8 },
  { stage: "summarize", label: "Scrivo il riassunto", weight: 18 },
  { stage: "done", label: "Pronto", weight: 4 },
];

export function stagePercent(stage: ArtifactStage): number {
  if (stage === "queued") return 2;
  if (stage === "failed") return 0;
  if (stage === "done") return 100;
  let done = 0;
  for (const s of ARTIFACT_STEPS) {
    if (s.stage === stage) {
      // Mid-stage estimate
      return Math.min(96, done + Math.round(s.weight * 0.45));
    }
    done += s.weight;
  }
  return Math.min(96, done);
}

/** Cumulative percent when a stage *starts*. */
export function percentAtStageStart(stage: ArtifactStage): number {
  if (stage === "queued") return 0;
  if (stage === "done") return 100;
  if (stage === "failed") return 0;
  let done = 0;
  for (const s of ARTIFACT_STEPS) {
    if (s.stage === stage) return done;
    done += s.weight;
  }
  return done;
}

export function estimateEta(
  stage: ArtifactStage,
  startedAt: string,
  bytes?: number | null
): number | null {
  if (stage === "done" || stage === "failed") return 0;
  const elapsed = (Date.now() - new Date(startedAt).getTime()) / 1000;
  const startPct = percentAtStageStart(stage) || 1;
  // Heuristic remaining based on progress so far
  const current = Math.max(startPct, stagePercent(stage));
  if (current < 3) {
    const sizeHint = bytes ? Math.min(90, Math.max(20, bytes / (180 * 1024))) : 45;
    return Math.round(sizeHint);
  }
  const totalEst = elapsed / (current / 100);
  return Math.max(3, Math.round(totalEst - elapsed));
}

export function parseCueJson(raw: string): TranscriptCue[] {
  const cleaned = raw
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    const m = cleaned.match(/\[[\s\S]*\]/);
    if (!m) return [];
    try {
      parsed = JSON.parse(m[0]);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(parsed)) return [];
  const cues: TranscriptCue[] = [];
  for (const row of parsed) {
    if (!row || typeof row !== "object") continue;
    const r = row as Record<string, unknown>;
    const text = String(r.text || r.content || "").trim();
    if (!text) continue;
    const start = Number(r.start ?? r.start_time ?? r.offset ?? 0);
    const duration = Number(
      r.duration ?? r.dur ?? (r.end != null ? Number(r.end) - start : 3)
    );
    if (!Number.isFinite(start) || start < 0) continue;
    cues.push({
      start,
      duration: Number.isFinite(duration) && duration > 0 ? duration : 3,
      text,
    });
  }
  return cues.sort((a, b) => a.start - b.start);
}
