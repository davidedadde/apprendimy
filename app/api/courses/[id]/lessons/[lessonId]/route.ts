import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { enrollments, lessons } from "@/lib/db/schema";

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string; lessonId: string }> }
) {
  const { id, lessonId } = await params;
  const user = await requireUser();
  if (!user) {
    return NextResponse.json({ error: "Non autenticato" }, { status: 401 });
  }

  const [course] = await db
    .select()
    .from(enrollments)
    .where(and(eq(enrollments.id, id), eq(enrollments.userId, user.id)))
    .limit(1);

  if (!course || course.kind !== "custom") {
    return NextResponse.json({ error: "Non trovato" }, { status: 404 });
  }

  await db
    .delete(lessons)
    .where(
      and(
        eq(lessons.id, lessonId),
        eq(lessons.enrollmentId, id),
        eq(lessons.userId, user.id)
      )
    );

  return NextResponse.json({ ok: true });
}
