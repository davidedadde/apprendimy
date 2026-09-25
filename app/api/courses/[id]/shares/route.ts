import { and, eq, ilike, or } from "drizzle-orm";
import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { courseShares, enrollments, users } from "@/lib/db/schema";
import { makeShareCode, makeShareSlug } from "@/lib/media";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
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

  const rows = await db
    .select({
      id: courseShares.id,
      userId: users.id,
      name: users.name,
      email: users.email,
      createdAt: courseShares.createdAt,
    })
    .from(courseShares)
    .innerJoin(users, eq(users.id, courseShares.sharedWithUserId))
    .where(eq(courseShares.enrollmentId, id));

  return NextResponse.json({
    shares: rows,
    shareSlug: course.shareSlug,
    shareCode: course.shareCode,
    visibility: course.visibility,
  });
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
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

  const body = (await req.json()) as {
    email?: string;
    username?: string;
    ensureInviteLink?: boolean;
  };

  if (body.ensureInviteLink) {
    const patch: Partial<typeof enrollments.$inferInsert> = {};
    if (!course.shareSlug) patch.shareSlug = makeShareSlug(course.title);
    if (!course.shareCode) patch.shareCode = makeShareCode();
    if (Object.keys(patch).length) {
      const [u] = await db
        .update(enrollments)
        .set(patch)
        .where(eq(enrollments.id, id))
        .returning({
          shareSlug: enrollments.shareSlug,
          shareCode: enrollments.shareCode,
        });
      return NextResponse.json({
        invitePath: `/i/${u.shareSlug}?k=${u.shareCode}`,
        shareSlug: u.shareSlug,
        shareCode: u.shareCode,
      });
    }
    return NextResponse.json({
      invitePath: `/i/${course.shareSlug}?k=${course.shareCode}`,
      shareSlug: course.shareSlug,
      shareCode: course.shareCode,
    });
  }

  const email = String(body.email || "").trim().toLowerCase();
  const username = String(body.username || "").trim();

  if (!email && !username) {
    return NextResponse.json(
      { error: "Inserisci email o nome utente" },
      { status: 400 }
    );
  }

  const [target] = await db
    .select({ id: users.id, email: users.email, name: users.name })
    .from(users)
    .where(
      email
        ? eq(users.email, email)
        : or(
            eq(users.name, username),
            ilike(users.name, username),
            ilike(users.email, `${username.toLowerCase()}@%`)
          )
    )
    .limit(1);

  if (!target) {
    return NextResponse.json(
      { error: "Utente non trovato. Deve essere già registrato." },
      { status: 404 }
    );
  }

  if (target.id === user.id) {
    return NextResponse.json(
      { error: "Non puoi condividere con te stesso" },
      { status: 400 }
    );
  }

  try {
    await db.insert(courseShares).values({
      enrollmentId: id,
      sharedWithUserId: target.id,
      createdByUserId: user.id,
    });
  } catch {
    return NextResponse.json({ error: "Già condiviso con questo utente" }, { status: 409 });
  }

  return NextResponse.json({
    ok: true,
    user: { id: target.id, name: target.name, email: target.email },
  });
}
