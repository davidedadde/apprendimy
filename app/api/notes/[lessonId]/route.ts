import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { enrollments, lessonNotes, lessons } from "@/lib/db/schema";
import { htmlToPreview } from "@/lib/notes";

type Ctx = { params: Promise<{ lessonId: string }> };

export async function GET(_req: Request, { params }: Ctx) {
  const { lessonId } = await params;
  const user = await requireUser();
  if (!user) {
    return NextResponse.json({ error: "Non autenticato" }, { status: 401 });
  }

  const [row] = await db
    .select({
      id: lessonNotes.id,
      html: lessonNotes.html,
      plainPreview: lessonNotes.plainPreview,
      updatedAt: lessonNotes.updatedAt,
      lessonTitle: lessons.title,
      enrollmentId: lessons.enrollmentId,
      courseTitle: enrollments.title,
    })
    .from(lessonNotes)
    .innerJoin(lessons, eq(lessons.id, lessonNotes.lessonId))
    .innerJoin(enrollments, eq(enrollments.id, lessons.enrollmentId))
    .where(
      and(eq(lessonNotes.userId, user.id), eq(lessonNotes.lessonId, lessonId))
    )
    .limit(1);

  if (!row) {
    return NextResponse.json({ html: null });
  }

  return NextResponse.json({
    id: row.id,
    lessonId,
    html: row.html,
    preview: row.plainPreview,
    lessonTitle: row.lessonTitle,
    enrollmentId: row.enrollmentId,
    courseTitle: row.courseTitle,
    updatedAt: row.updatedAt.toISOString(),
  });
}

export async function PUT(req: Request, { params }: Ctx) {
  const { lessonId } = await params;
  const user = await requireUser();
  if (!user) {
    return NextResponse.json({ error: "Non autenticato" }, { status: 401 });
  }

  const [lesson] = await db
    .select({ id: lessons.id })
    .from(lessons)
    .where(and(eq(lessons.id, lessonId), eq(lessons.userId, user.id)))
    .limit(1);

  if (!lesson) {
    return NextResponse.json({ error: "Lezione non trovata" }, { status: 404 });
  }

  const body = (await req.json()) as { html?: string };
  const html = typeof body.html === "string" ? body.html.slice(0, 500_000) : "";
  const preview = htmlToPreview(html);
  const now = new Date();

  const [existing] = await db
    .select({ id: lessonNotes.id })
    .from(lessonNotes)
    .where(
      and(eq(lessonNotes.userId, user.id), eq(lessonNotes.lessonId, lessonId))
    )
    .limit(1);

  if (existing) {
    await db
      .update(lessonNotes)
      .set({ html, plainPreview: preview, updatedAt: now })
      .where(eq(lessonNotes.id, existing.id));
  } else {
    await db.insert(lessonNotes).values({
      userId: user.id,
      lessonId,
      html,
      plainPreview: preview,
      updatedAt: now,
    });
  }

  return NextResponse.json({ ok: true, updatedAt: now.toISOString() });
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const { lessonId } = await params;
  const user = await requireUser();
  if (!user) {
    return NextResponse.json({ error: "Non autenticato" }, { status: 401 });
  }

  await db
    .delete(lessonNotes)
    .where(
      and(eq(lessonNotes.userId, user.id), eq(lessonNotes.lessonId, lessonId))
    );

  return NextResponse.json({ ok: true });
}
