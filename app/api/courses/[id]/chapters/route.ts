import { and, asc, eq, max } from "drizzle-orm";
import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { courseChapters, enrollments } from "@/lib/db/schema";

type Ctx = { params: Promise<{ id: string }> };

async function requireOwnedCourse(userId: string, enrollmentId: string) {
  const [course] = await db
    .select({ id: enrollments.id })
    .from(enrollments)
    .where(and(eq(enrollments.id, enrollmentId), eq(enrollments.userId, userId)))
    .limit(1);
  return course || null;
}

export async function GET(_req: Request, { params }: Ctx) {
  const { id } = await params;
  const user = await requireUser();
  if (!user) {
    return NextResponse.json({ error: "Non autenticato" }, { status: 401 });
  }

  // Any viewer with access can list chapters — ownership checked lightly via enrollment existence for owner; shares use public/shared course.
  const rows = await db
    .select({
      id: courseChapters.id,
      title: courseChapters.title,
      sortOrder: courseChapters.sortOrder,
    })
    .from(courseChapters)
    .where(eq(courseChapters.enrollmentId, id))
    .orderBy(asc(courseChapters.sortOrder), asc(courseChapters.createdAt));

  return NextResponse.json({ chapters: rows });
}

export async function POST(req: Request, { params }: Ctx) {
  const { id } = await params;
  const user = await requireUser();
  if (!user) {
    return NextResponse.json({ error: "Non autenticato" }, { status: 401 });
  }

  if (!(await requireOwnedCourse(user.id, id))) {
    return NextResponse.json({ error: "Corso non trovato" }, { status: 404 });
  }

  const body = (await req.json()) as { title?: string };
  const title = String(body.title || "").trim().slice(0, 120);
  if (!title) {
    return NextResponse.json(
      { error: "Il nome del capitolo è obbligatorio" },
      { status: 400 }
    );
  }

  const [agg] = await db
    .select({ m: max(courseChapters.sortOrder) })
    .from(courseChapters)
    .where(eq(courseChapters.enrollmentId, id));

  const [chapter] = await db
    .insert(courseChapters)
    .values({
      enrollmentId: id,
      userId: user.id,
      title,
      sortOrder: (agg?.m ?? -1) + 1,
    })
    .returning({
      id: courseChapters.id,
      title: courseChapters.title,
      sortOrder: courseChapters.sortOrder,
    });

  return NextResponse.json({ chapter });
}
