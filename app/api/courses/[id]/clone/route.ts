import { and, asc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { enrollments, lessons, courseChapters } from "@/lib/db/schema";
import { makeShareSlug } from "@/lib/media";
import { rateLimit } from "@/lib/rate-limit";

/** Clone a public custom course into the current user's library. */
export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const user = await requireUser();
  if (!user) {
    return NextResponse.json({ error: "Non autenticato" }, { status: 401 });
  }

  const limited = rateLimit(`clone-course:${user.id}`, 20);
  if (!limited.ok) {
    return NextResponse.json({ error: "Rate limit" }, { status: 429 });
  }

  const [source] = await db
    .select()
    .from(enrollments)
    .where(eq(enrollments.id, id))
    .limit(1);

  if (!source) {
    return NextResponse.json({ error: "Corso non trovato" }, { status: 404 });
  }

  if (source.userId === user.id) {
    return NextResponse.json({ enrollmentId: source.id, alreadyOwned: true });
  }

  if (source.visibility !== "public") {
    return NextResponse.json(
      { error: "Questo corso è privato" },
      { status: 403 }
    );
  }

  const [copy] = await db
    .insert(enrollments)
    .values({
      userId: user.id,
      sessionId: null,
      planCandidateId: null,
      clonedFromId: source.id,
      title: source.title,
      summary: source.summary,
      coverUrl: source.coverUrl,
      accentColor: source.accentColor,
      kind: "custom",
      visibility: "private",
      shareSlug: makeShareSlug(source.title),
    })
    .returning({ id: enrollments.id });

  const sourceChapters = await db
    .select()
    .from(courseChapters)
    .where(eq(courseChapters.enrollmentId, source.id))
    .orderBy(asc(courseChapters.sortOrder));

  const chapterIdMap = new Map<string, string>();
  for (const ch of sourceChapters) {
    const [created] = await db
      .insert(courseChapters)
      .values({
        enrollmentId: copy.id,
        userId: user.id,
        title: ch.title,
        sortOrder: ch.sortOrder,
      })
      .returning({ id: courseChapters.id });
    chapterIdMap.set(ch.id, created.id);
  }

  const sourceLessons = await db
    .select()
    .from(lessons)
    .where(eq(lessons.enrollmentId, source.id))
    .orderBy(asc(lessons.sortOrder));

  if (sourceLessons.length) {
    await db.insert(lessons).values(
      sourceLessons.map((l) => ({
        enrollmentId: copy.id,
        userId: user.id,
        chapterId: l.chapterId ? chapterIdMap.get(l.chapterId) || null : null,
        sourceLessonId: l.id,
        sortOrder: l.sortOrder,
        title: l.title,
        author: l.author,
        coverUrl: l.coverUrl,
        type: l.type,
        youtubeId: l.youtubeId,
        sourceUrl: l.sourceUrl,
        durationSeconds: l.durationSeconds,
        description: l.description,
      }))
    );
  }

  return NextResponse.json({ enrollmentId: copy.id });
}
