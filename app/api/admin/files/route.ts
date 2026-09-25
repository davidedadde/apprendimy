import { and, count, desc, eq, ilike, isNotNull, or } from "drizzle-orm";
import { NextResponse } from "next/server";
import { requireSuperAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { enrollments, lessonArtifacts, lessons, users } from "@/lib/db/schema";

const PAGE_SIZE = 40;

export async function GET(req: Request) {
  const admin = await requireSuperAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Non autorizzato" }, { status: 403 });
  }

  const url = new URL(req.url);
  const q = String(url.searchParams.get("q") || "").trim();
  const kind = String(url.searchParams.get("kind") || "all");
  const page = Math.max(1, Number(url.searchParams.get("page")) || 1);
  const offset = (page - 1) * PAGE_SIZE;

  const filters = [
    or(isNotNull(lessons.sourceUrl), isNotNull(lessons.coverUrl))!,
  ];

  if (q) {
    filters.push(
      or(
        ilike(lessons.title, `%${q}%`),
        ilike(users.email, `%${q}%`),
        ilike(enrollments.title, `%${q}%`)
      )!
    );
  }

  if (kind === "video") {
    filters.push(
      or(eq(lessons.type, "video"), isNotNull(lessons.youtubeId))!
    );
  } else if (kind === "doc") {
    filters.push(eq(lessons.type, "doc"));
  } else if (kind === "cover") {
    filters.push(isNotNull(lessons.coverUrl));
  }

  const where = and(...filters);

  const [totalRow] = await db
    .select({ n: count() })
    .from(lessons)
    .innerJoin(users, eq(lessons.userId, users.id))
    .innerJoin(enrollments, eq(lessons.enrollmentId, enrollments.id))
    .where(where);

  const rows = await db
    .select({
      id: lessons.id,
      title: lessons.title,
      type: lessons.type,
      sourceUrl: lessons.sourceUrl,
      coverUrl: lessons.coverUrl,
      youtubeId: lessons.youtubeId,
      createdAt: lessons.createdAt,
      ownerId: users.id,
      ownerEmail: users.email,
      ownerName: users.name,
      courseId: enrollments.id,
      courseTitle: enrollments.title,
      artifactStatus: lessonArtifacts.status,
    })
    .from(lessons)
    .innerJoin(users, eq(lessons.userId, users.id))
    .innerJoin(enrollments, eq(lessons.enrollmentId, enrollments.id))
    .leftJoin(lessonArtifacts, eq(lessonArtifacts.lessonId, lessons.id))
    .where(where)
    .orderBy(desc(lessons.createdAt))
    .limit(PAGE_SIZE)
    .offset(offset);

  return NextResponse.json({
    files: rows.map((r) => ({
      ...r,
      hasPrivateStorageUrl: Boolean(
        r.sourceUrl?.includes("apprendimy/") ||
          r.coverUrl?.includes("apprendimy/") ||
          r.sourceUrl?.includes("r2.cloudflarestorage.com") ||
          r.coverUrl?.includes("r2.cloudflarestorage.com")
      ),
    })),
    page,
    pageSize: PAGE_SIZE,
    total: Number(totalRow?.n) || 0,
  });
}
