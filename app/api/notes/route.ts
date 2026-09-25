import { and, desc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { enrollments, lessonNotes, lessons } from "@/lib/db/schema";
import { htmlToPreview } from "@/lib/notes";

export async function GET() {
  const user = await requireUser();
  if (!user) {
    return NextResponse.json({ error: "Non autenticato" }, { status: 401 });
  }

  const rows = await db
    .select({
      id: lessonNotes.id,
      lessonId: lessonNotes.lessonId,
      html: lessonNotes.html,
      plainPreview: lessonNotes.plainPreview,
      updatedAt: lessonNotes.updatedAt,
      createdAt: lessonNotes.createdAt,
      lessonTitle: lessons.title,
      enrollmentId: lessons.enrollmentId,
      courseTitle: enrollments.title,
    })
    .from(lessonNotes)
    .innerJoin(lessons, eq(lessons.id, lessonNotes.lessonId))
    .innerJoin(enrollments, eq(enrollments.id, lessons.enrollmentId))
    .where(eq(lessonNotes.userId, user.id))
    .orderBy(desc(lessonNotes.updatedAt));

  return NextResponse.json({
    notes: rows
      .filter((r) => Boolean(r.html && stripEmpty(r.html)))
      .map((r) => ({
      id: r.id,
      lessonId: r.lessonId,
      lessonTitle: r.lessonTitle,
      enrollmentId: r.enrollmentId,
      courseTitle: r.courseTitle,
      preview: r.plainPreview || htmlToPreview(r.html),
      hasContent: true,
      updatedAt: r.updatedAt.toISOString(),
      createdAt: r.createdAt.toISOString(),
    })),
  });
}

function stripEmpty(html: string) {
  return html
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Bulk import from localStorage migration payloads. */
export async function POST(req: Request) {
  const user = await requireUser();
  if (!user) {
    return NextResponse.json({ error: "Non autenticato" }, { status: 401 });
  }

  const body = (await req.json()) as {
    items?: { lessonId: string; html: string }[];
  };
  const items = Array.isArray(body.items) ? body.items : [];
  if (!items.length) {
    return NextResponse.json({ imported: 0 });
  }

  let imported = 0;
  for (const item of items.slice(0, 200)) {
    if (!item.lessonId || typeof item.html !== "string") continue;
    const html = item.html.slice(0, 500_000);
    if (!stripEmpty(html)) continue;

    const [lesson] = await db
      .select({ id: lessons.id })
      .from(lessons)
      .where(and(eq(lessons.id, item.lessonId), eq(lessons.userId, user.id)))
      .limit(1);
    if (!lesson) continue;

    const [existing] = await db
      .select({ id: lessonNotes.id, updatedAt: lessonNotes.updatedAt })
      .from(lessonNotes)
      .where(
        and(
          eq(lessonNotes.userId, user.id),
          eq(lessonNotes.lessonId, item.lessonId)
        )
      )
      .limit(1);

    // Don't overwrite newer server copies
    if (existing) continue;

    await db.insert(lessonNotes).values({
      userId: user.id,
      lessonId: item.lessonId,
      html,
      plainPreview: htmlToPreview(html),
      updatedAt: new Date(),
    });
    imported += 1;
  }

  return NextResponse.json({ imported });
}
