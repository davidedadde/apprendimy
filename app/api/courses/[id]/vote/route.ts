import { and, eq, sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { courseVotes, enrollments } from "@/lib/db/schema";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const user = await requireUser();
  if (!user) {
    return NextResponse.json({ error: "Non autenticato" }, { status: 401 });
  }

  const body = (await req.json()) as { value?: number };
  const value = body.value === 0 ? 0 : 1;

  const [course] = await db
    .select()
    .from(enrollments)
    .where(and(eq(enrollments.id, id), eq(enrollments.visibility, "public")))
    .limit(1);

  if (!course) {
    return NextResponse.json({ error: "Corso pubblico non trovato" }, { status: 404 });
  }

  const [existing] = await db
    .select()
    .from(courseVotes)
    .where(
      and(eq(courseVotes.enrollmentId, id), eq(courseVotes.userId, user.id))
    )
    .limit(1);

  if (value === 0) {
    if (existing) {
      await db.delete(courseVotes).where(eq(courseVotes.id, existing.id));
      await db
        .update(enrollments)
        .set({ voteScore: sql`greatest(${enrollments.voteScore} - 1, 0)` })
        .where(eq(enrollments.id, id));
    }
  } else if (!existing) {
    await db.insert(courseVotes).values({
      enrollmentId: id,
      userId: user.id,
      value: 1,
    });
    await db
      .update(enrollments)
      .set({ voteScore: sql`${enrollments.voteScore} + 1` })
      .where(eq(enrollments.id, id));
  }

  const [updated] = await db
    .select({ voteScore: enrollments.voteScore })
    .from(enrollments)
    .where(eq(enrollments.id, id))
    .limit(1);

  const [mine] = await db
    .select()
    .from(courseVotes)
    .where(
      and(eq(courseVotes.enrollmentId, id), eq(courseVotes.userId, user.id))
    )
    .limit(1);

  return NextResponse.json({
    voteScore: updated?.voteScore ?? 0,
    voted: Boolean(mine),
  });
}
