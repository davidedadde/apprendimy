import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { courseChapters, enrollments, lessons } from "@/lib/db/schema";

type Ctx = { params: Promise<{ id: string; chapterId: string }> };

export async function PATCH(req: Request, { params }: Ctx) {
  const { id, chapterId } = await params;
  const user = await requireUser();
  if (!user) {
    return NextResponse.json({ error: "Non autenticato" }, { status: 401 });
  }

  const [course] = await db
    .select({ id: enrollments.id })
    .from(enrollments)
    .where(and(eq(enrollments.id, id), eq(enrollments.userId, user.id)))
    .limit(1);
  if (!course) {
    return NextResponse.json({ error: "Corso non trovato" }, { status: 404 });
  }

  const body = (await req.json()) as { title?: string; sortOrder?: number };
  const patch: Partial<typeof courseChapters.$inferInsert> = {};

  if (typeof body.title === "string") {
    const title = body.title.trim().slice(0, 120);
    if (!title) {
      return NextResponse.json(
        { error: "Il nome del capitolo è obbligatorio" },
        { status: 400 }
      );
    }
    patch.title = title;
  }
  if (typeof body.sortOrder === "number" && Number.isFinite(body.sortOrder)) {
    patch.sortOrder = Math.max(0, Math.floor(body.sortOrder));
  }

  if (!Object.keys(patch).length) {
    return NextResponse.json({ error: "Niente da aggiornare" }, { status: 400 });
  }

  const [updated] = await db
    .update(courseChapters)
    .set(patch)
    .where(
      and(
        eq(courseChapters.id, chapterId),
        eq(courseChapters.enrollmentId, id),
        eq(courseChapters.userId, user.id)
      )
    )
    .returning({
      id: courseChapters.id,
      title: courseChapters.title,
      sortOrder: courseChapters.sortOrder,
    });

  if (!updated) {
    return NextResponse.json({ error: "Capitolo non trovato" }, { status: 404 });
  }

  return NextResponse.json({ chapter: updated });
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const { id, chapterId } = await params;
  const user = await requireUser();
  if (!user) {
    return NextResponse.json({ error: "Non autenticato" }, { status: 401 });
  }

  const [course] = await db
    .select({ id: enrollments.id })
    .from(enrollments)
    .where(and(eq(enrollments.id, id), eq(enrollments.userId, user.id)))
    .limit(1);
  if (!course) {
    return NextResponse.json({ error: "Corso non trovato" }, { status: 404 });
  }

  // Detach lessons first (also handled by ON DELETE SET NULL)
  await db
    .update(lessons)
    .set({ chapterId: null })
    .where(
      and(eq(lessons.enrollmentId, id), eq(lessons.chapterId, chapterId))
    );

  await db
    .delete(courseChapters)
    .where(
      and(
        eq(courseChapters.id, chapterId),
        eq(courseChapters.enrollmentId, id),
        eq(courseChapters.userId, user.id)
      )
    );

  return NextResponse.json({ ok: true });
}
