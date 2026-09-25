import { and, asc, count, eq, inArray, ne, or } from "drizzle-orm";
import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  courseShares,
  courseVisits,
  courseVotes,
  enrollments,
  lessonNotes,
  lessons,
  progress,
} from "@/lib/db/schema";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Ctx) {
  const { id } = await params;
  const user = await requireUser();
  if (!user) {
    return NextResponse.json({ error: "Non autenticato" }, { status: 401 });
  }

  const [course] = await db
    .select({
      id: enrollments.id,
      userId: enrollments.userId,
      title: enrollments.title,
      visibility: enrollments.visibility,
      voteScore: enrollments.voteScore,
    })
    .from(enrollments)
    .where(eq(enrollments.id, id))
    .limit(1);

  if (!course) {
    return NextResponse.json({ error: "Corso non trovato" }, { status: 404 });
  }
  if (course.userId !== user.id) {
    return NextResponse.json({ error: "Non autorizzato" }, { status: 403 });
  }

  const courseLessons = await db
    .select({
      id: lessons.id,
      title: lessons.title,
      sortOrder: lessons.sortOrder,
      type: lessons.type,
    })
    .from(lessons)
    .where(eq(lessons.enrollmentId, id))
    .orderBy(asc(lessons.sortOrder));

  const sourceIds = courseLessons.map((l) => l.id);

  // Lessons that map to this course (original + clones)
  const relatedLessons =
    sourceIds.length === 0
      ? []
      : await db
          .select({
            id: lessons.id,
            sourceLessonId: lessons.sourceLessonId,
          })
          .from(lessons)
          .where(
            or(
              inArray(lessons.id, sourceIds),
              inArray(lessons.sourceLessonId, sourceIds)
            )!
          );

  const relatedIds = relatedLessons.map((l) => l.id);
  const sourceOf = new Map<string, string>();
  for (const l of relatedLessons) {
    sourceOf.set(l.id, l.sourceLessonId || l.id);
  }

  const [
    [savesRow],
    [visitsRow],
    [sharesRow],
    [votesRow],
  ] = await Promise.all([
    db
      .select({ n: count() })
      .from(enrollments)
      .where(eq(enrollments.clonedFromId, id)),
    db
      .select({ n: count() })
      .from(courseVisits)
      .where(
        and(eq(courseVisits.enrollmentId, id), ne(courseVisits.userId, user.id))
      ),
    db
      .select({ n: count() })
      .from(courseShares)
      .where(eq(courseShares.enrollmentId, id)),
    db
      .select({ n: count() })
      .from(courseVotes)
      .where(eq(courseVotes.enrollmentId, id)),
  ]);

  let progressRows: {
    userId: string;
    lessonId: string;
    completed: boolean;
    videoPercent: string;
  }[] = [];
  let noteRows: { lessonId: string; userId: string }[] = [];

  if (relatedIds.length) {
    [progressRows, noteRows] = await Promise.all([
      db
        .select({
          userId: progress.userId,
          lessonId: progress.lessonId,
          completed: progress.completed,
          videoPercent: progress.videoPercent,
        })
        .from(progress)
        .where(
          and(
            inArray(progress.lessonId, relatedIds),
            ne(progress.userId, user.id)
          )
        ),
      db
        .select({
          lessonId: lessonNotes.lessonId,
          userId: lessonNotes.userId,
        })
        .from(lessonNotes)
        .where(
          and(
            inArray(lessonNotes.lessonId, relatedIds),
            ne(lessonNotes.userId, user.id)
          )
        ),
    ]);
  }

  const learnerIds = new Set(progressRows.map((p) => p.userId));
  const noteUserIds = new Set(noteRows.map((n) => n.userId));

  // Per source lesson aggregates
  type Agg = {
    viewers: Set<string>;
    completed: Set<string>;
    percentSum: number;
    percentN: number;
    notes: number;
  };
  const bySource = new Map<string, Agg>();
  for (const l of courseLessons) {
    bySource.set(l.id, {
      viewers: new Set(),
      completed: new Set(),
      percentSum: 0,
      percentN: 0,
      notes: 0,
    });
  }

  for (const p of progressRows) {
    const src = sourceOf.get(p.lessonId);
    if (!src || !bySource.has(src)) continue;
    const agg = bySource.get(src)!;
    agg.viewers.add(p.userId);
    if (p.completed) agg.completed.add(p.userId);
    const pct = Number(p.videoPercent) || 0;
    if (pct > 0 || p.completed) {
      agg.percentSum += p.completed ? Math.max(pct, 100) : pct;
      agg.percentN += 1;
    }
  }

  for (const n of noteRows) {
    const src = sourceOf.get(n.lessonId);
    if (!src || !bySource.has(src)) continue;
    bySource.get(src)!.notes += 1;
  }

  const episodeStats = courseLessons.map((l) => {
    const agg = bySource.get(l.id)!;
    return {
      id: l.id,
      title: l.title,
      sortOrder: l.sortOrder,
      type: l.type,
      viewers: agg.viewers.size,
      completed: agg.completed.size,
      avgPercent:
        agg.percentN > 0
          ? Math.round(agg.percentSum / agg.percentN)
          : 0,
      notes: agg.notes,
    };
  });

  const totalEpisodeViews = episodeStats.reduce((s, e) => s + e.viewers, 0);
  const totalCompletions = episodeStats.reduce((s, e) => s + e.completed, 0);

  return NextResponse.json({
    course: {
      id: course.id,
      title: course.title,
      visibility: course.visibility,
    },
    summary: {
      saves: Number(savesRow?.n) || 0,
      visits: Number(visitsRow?.n) || 0,
      learners: learnerIds.size,
      shares: Number(sharesRow?.n) || 0,
      votes: Number(votesRow?.n) || 0,
      voteScore: course.voteScore || 0,
      notes: noteRows.length,
      noteTakers: noteUserIds.size,
      episodeViews: totalEpisodeViews,
      episodeCompletions: totalCompletions,
      lessons: courseLessons.length,
    },
    episodes: episodeStats,
  });
}
