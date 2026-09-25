import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { resolveCoverUrl } from "@/lib/covers";
import { normalizeCourseColor } from "@/lib/course-colors";
import { db } from "@/lib/db";
import { enrollments } from "@/lib/db/schema";
import { makeShareCode, makeShareSlug } from "@/lib/media";

export async function PATCH(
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
    return NextResponse.json({ error: "Corso non trovato" }, { status: 404 });
  }

  const body = (await req.json()) as {
    title?: string;
    summary?: string;
    visibility?: "private" | "public";
    coverUrl?: string;
    accentColor?: string;
    regenerateCover?: boolean;
    rotateShareCode?: boolean;
  };

  const patch: Partial<typeof enrollments.$inferInsert> = {};

  if (typeof body.title === "string" && body.title.trim()) {
    patch.title = body.title.trim().slice(0, 120);
  }

  if (typeof body.summary === "string") {
    const next = body.summary.trim().slice(0, 800);
    patch.summary = next || null;
  }

  if (body.visibility === "public" || body.visibility === "private") {
    patch.visibility = body.visibility;
    if (!course.shareSlug) {
      patch.shareSlug = makeShareSlug(course.title);
    }
    if (body.visibility === "private" && !course.shareCode) {
      patch.shareCode = makeShareCode();
    }
  }

  if (typeof body.coverUrl === "string" && body.coverUrl.trim()) {
    const raw = body.coverUrl.trim();
    // Studio-generated covers (data URL) or linked remote images — no object storage.
    if (/^data:image\/(jpeg|jpg|png|webp);base64,/i.test(raw)) {
      if (raw.length > 450_000) {
        return NextResponse.json(
          { error: "Copertina troppo grande" },
          { status: 400 }
        );
      }
      patch.coverUrl = raw;
    } else {
      try {
        const u = new URL(raw);
        if (!/^https?:$/i.test(u.protocol)) throw new Error("bad");
        patch.coverUrl = u.toString().slice(0, 2000);
      } catch {
        return NextResponse.json(
          { error: "URL copertina non valido" },
          { status: 400 }
        );
      }
    }
  }

  if (typeof body.accentColor === "string") {
    patch.accentColor = normalizeCourseColor(body.accentColor);
  }

  if (body.regenerateCover) {
    patch.coverUrl = await resolveCoverUrl({
      userId: user.id,
      title: course.title,
      summary: course.summary,
      youtubeId: null,
    });
  }

  if (body.rotateShareCode) {
    patch.shareCode = makeShareCode();
    if (!course.shareSlug) patch.shareSlug = makeShareSlug(course.title);
  }

  if (!Object.keys(patch).length) {
    return NextResponse.json({
      id: course.id,
      title: course.title,
      summary: course.summary,
      visibility: course.visibility,
      shareSlug: course.shareSlug,
      shareCode: course.shareCode,
      coverUrl: course.coverUrl,
      accentColor: normalizeCourseColor(course.accentColor),
    });
  }

  const [updated] = await db
    .update(enrollments)
    .set(patch)
    .where(eq(enrollments.id, id))
    .returning({
      id: enrollments.id,
      title: enrollments.title,
      summary: enrollments.summary,
      visibility: enrollments.visibility,
      shareSlug: enrollments.shareSlug,
      shareCode: enrollments.shareCode,
      coverUrl: enrollments.coverUrl,
      accentColor: enrollments.accentColor,
    });

  return NextResponse.json({
    ...updated,
    accentColor: normalizeCourseColor(updated.accentColor),
  });
}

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
    .where(eq(enrollments.id, id))
    .limit(1);

  if (!course) {
    return NextResponse.json({ error: "Non trovato" }, { status: 404 });
  }

  const isOwner = course.userId === user.id;
  if (!isOwner && course.visibility !== "public") {
    return NextResponse.json({ error: "Non autorizzato" }, { status: 403 });
  }

  return NextResponse.json({
    id: course.id,
    title: course.title,
    summary: course.summary,
    visibility: course.visibility,
    shareSlug: course.shareSlug,
    shareCode: isOwner ? course.shareCode : null,
    coverUrl: course.coverUrl,
    accentColor: normalizeCourseColor(course.accentColor),
    kind: course.kind,
    voteScore: course.voteScore,
    isOwner,
  });
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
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

  await db.delete(enrollments).where(eq(enrollments.id, id));

  return NextResponse.json({ ok: true });
}
