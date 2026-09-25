import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { TRANSLATE_TARGETS, translateCues } from "@/lib/ai/translate-cues";
import { requireUser } from "@/lib/auth";
import { canAccessLesson } from "@/lib/course-access";
import { db } from "@/lib/db";
import { lessonArtifacts, lessons } from "@/lib/db/schema";
import { rateLimit } from "@/lib/rate-limit";
import type { TranscriptCue } from "@/lib/types";
import { fetchCaptionCues, getCaptionCatalog } from "@/lib/youtube/captions";

const TRANSCRIPT_TRACK = "__transcript__";

/**
 * GET /api/lessons/:id/captions
 *   → { tracks, translationLanguages }
 * GET /api/lessons/:id/captions?lang=en
 *   → { cues, track }  (YouTube track, or the stored transcript)
 * GET /api/lessons/:id/captions?lang=en&tlang=it
 *   → cues translated with AI (YouTube blocks server-side auto-translate)
 */
export async function GET(
  req: Request,
  { params }: { params: Promise<{ lessonId: string }> }
) {
  const { lessonId } = await params;
  const user = await requireUser();
  if (!user) {
    return NextResponse.json({ error: "Non autenticato" }, { status: 401 });
  }
  if (!(await canAccessLesson(user.id, lessonId))) {
    return NextResponse.json({ error: "Non trovata" }, { status: 404 });
  }

  const [lesson] = await db
    .select({ youtubeId: lessons.youtubeId })
    .from(lessons)
    .where(eq(lessons.id, lessonId))
    .limit(1);
  if (!lesson) {
    return NextResponse.json({ error: "Non trovata" }, { status: 404 });
  }

  const { searchParams } = new URL(req.url);
  const lang = searchParams.get("lang");
  const tlang = searchParams.get("tlang");

  const loadTranscript = async (): Promise<TranscriptCue[]> => {
    const [a] = await db
      .select({ transcript: lessonArtifacts.transcript })
      .from(lessonArtifacts)
      .where(eq(lessonArtifacts.lessonId, lessonId))
      .limit(1);
    return a?.transcript || [];
  };

  try {
    /* ---------- Catalog ---------- */
    if (!lang && !tlang) {
      if (lesson.youtubeId) {
        const catalog = await getCaptionCatalog(lesson.youtubeId);
        return NextResponse.json({
          tracks: catalog.tracks.map((t) => ({
            languageCode: t.languageCode,
            name: t.name,
            kind: t.kind,
          })),
          translationLanguages: TRANSLATE_TARGETS,
        });
      }
      const transcript = await loadTranscript();
      return NextResponse.json({
        tracks: transcript.length
          ? [{ languageCode: TRANSCRIPT_TRACK, name: "Trascrizione", kind: "manual" }]
          : [],
        translationLanguages: transcript.length ? TRANSLATE_TARGETS : [],
      });
    }

    /* ---------- Source cues ---------- */
    let cues: TranscriptCue[] = [];
    let track: { languageCode: string; name: string; kind: string } | null =
      null;

    if (lesson.youtubeId && lang !== TRANSCRIPT_TRACK) {
      const r = await fetchCaptionCues(lesson.youtubeId, { lang });
      cues = r.cues;
      track = r.track
        ? { languageCode: r.track.languageCode, name: r.track.name, kind: r.track.kind }
        : null;
    }
    if (!cues.length) {
      cues = await loadTranscript();
      if (cues.length) {
        track = { languageCode: TRANSCRIPT_TRACK, name: "Trascrizione", kind: "manual" };
      }
    }

    /* ---------- Translate ---------- */
    if (tlang && cues.length && tlang !== track?.languageCode) {
      const limited = rateLimit(`captions-translate:${user.id}`, 12);
      if (!limited.ok) {
        return NextResponse.json({ error: "Rate limit" }, { status: 429 });
      }
      const key = `${lesson.youtubeId || lessonId}:${track?.languageCode || "src"}`;
      cues = await translateCues(user.id, cues, tlang, key);
    }

    return NextResponse.json({ cues, track, tlang: tlang || null });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Sottotitoli non disponibili" },
      { status: 502 }
    );
  }
}
