import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { courseShares, courseVisits, enrollments } from "@/lib/db/schema";

type Ctx = { params: Promise<{ id: string }> };

/** Record a unique visit to a course hub (study page). */
export async function POST(_req: Request, { params }: Ctx) {
  const { id } = await params;
  const user = await requireUser();
  if (!user) {
    return NextResponse.json({ error: "Non autenticato" }, { status: 401 });
  }

  const [course] = await db
    .select({
      id: enrollments.id,
      userId: enrollments.userId,
      visibility: enrollments.visibility,
    })
    .from(enrollments)
    .where(eq(enrollments.id, id))
    .limit(1);

  if (!course) {
    return NextResponse.json({ error: "Corso non trovato" }, { status: 404 });
  }

  // Owner visits don't count toward creator analytics
  if (course.userId === user.id) {
    return NextResponse.json({ ok: true, counted: false });
  }

  let allowed = course.visibility === "public";
  if (!allowed) {
    const [share] = await db
      .select({ id: courseShares.id })
      .from(courseShares)
      .where(
        and(
          eq(courseShares.enrollmentId, id),
          eq(courseShares.sharedWithUserId, user.id)
        )
      )
      .limit(1);
    allowed = Boolean(share);
  }

  if (!allowed) {
    return NextResponse.json({ error: "Non autorizzato" }, { status: 403 });
  }

  await db
    .insert(courseVisits)
    .values({
      enrollmentId: id,
      userId: user.id,
      lastViewedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: [courseVisits.enrollmentId, courseVisits.userId],
      set: { lastViewedAt: new Date() },
    });

  return NextResponse.json({ ok: true, counted: true });
}
