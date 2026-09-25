import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { courseShares, enrollments } from "@/lib/db/schema";

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string; shareId: string }> }
) {
  const { id, shareId } = await params;
  const user = await requireUser();
  if (!user) {
    return NextResponse.json({ error: "Non autenticato" }, { status: 401 });
  }

  const [course] = await db
    .select()
    .from(enrollments)
    .where(and(eq(enrollments.id, id), eq(enrollments.userId, user.id)))
    .limit(1);

  if (!course) {
    return NextResponse.json({ error: "Non trovato" }, { status: 404 });
  }

  await db
    .delete(courseShares)
    .where(
      and(eq(courseShares.id, shareId), eq(courseShares.enrollmentId, id))
    );

  return NextResponse.json({ ok: true });
}
