import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { resolveCoverUrl } from "@/lib/covers";
import { db } from "@/lib/db";
import {
  enrollments,
  lessonArtifacts,
  lessons,
  planCandidates,
  studySessions,
} from "@/lib/db/schema";
import { rateLimit } from "@/lib/rate-limit";
import { cleanCourseTitle, guessAuthor } from "@/lib/titles";
import type { LessonDraft } from "@/lib/types";

export async function POST(req: Request) {
  const user = await requireUser();
  if (!user) {
    return NextResponse.json({ error: "Non autenticato" }, { status: 401 });
  }

  const limited = rateLimit(`enroll:${user.id}`, 20);
  if (!limited.ok) {
    return NextResponse.json({ error: "Rate limit" }, { status: 429 });
  }

  const { planId, sessionId } = (await req.json()) as {
    planId: string;
    sessionId: string;
  };

  const [plan] = await db
    .select()
    .from(planCandidates)
    .where(and(eq(planCandidates.id, planId), eq(planCandidates.userId, user.id)))
    .limit(1);

  if (!plan) {
    return NextResponse.json({ error: "Piano non trovato" }, { status: 404 });
  }

  const drafts = (plan.lessonsDraft || []) as LessonDraft[];
  const firstYt =
    drafts.find((d) => d.type === "video" && d.youtube_id)?.youtube_id || null;

  const title = cleanCourseTitle(plan.title, plan.variant);
  const coverUrl = await resolveCoverUrl({
    userId: user.id,
    title,
    summary: plan.summary,
    youtubeId: firstYt,
  });

  const [enrollment] = await db
    .insert(enrollments)
    .values({
      userId: user.id,
      sessionId,
      planCandidateId: planId,
      title,
      summary: plan.summary,
      coverUrl,
      kind: "ai",
      visibility: "private",
    })
    .returning({ id: enrollments.id });

  if (drafts.length) {
    const inserted = await db
      .insert(lessons)
      .values(
        drafts.map((l, i) => ({
          enrollmentId: enrollment.id,
          userId: user.id,
          sortOrder: i,
          title: l.title,
          author: guessAuthor(l),
          type: l.type,
          youtubeId: l.youtube_id || null,
          sourceUrl: l.source_url || null,
          durationSeconds: l.duration_seconds || null,
          description: l.description || null,
        }))
      )
      .returning({
        id: lessons.id,
        type: lessons.type,
        youtubeId: lessons.youtubeId,
      });

    const artifacts = inserted
      .filter((l) => l.type === "video" && l.youtubeId)
      .map((l) => ({
        lessonId: l.id,
        userId: user.id,
        status: "pending",
      }));

    if (artifacts.length) {
      await db.insert(lessonArtifacts).values(artifacts);
    }
  }

  await db
    .update(studySessions)
    .set({ status: "enrolled", updatedAt: new Date() })
    .where(
      and(eq(studySessions.id, sessionId), eq(studySessions.userId, user.id))
    );

  return NextResponse.json({ enrollmentId: enrollment.id });
}
