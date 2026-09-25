import { and, desc, eq, ilike, or, sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { courseVotes, enrollments, lessons, users } from "@/lib/db/schema";
import { normalizeCourseColor } from "@/lib/course-colors";
import { ensureExploreCatalogSeeded } from "@/lib/explore/seed";

export async function GET(req: Request) {
  try {
    const user = await requireUser();

    // Don't block the catalog response on seeding — warm in background.
    void ensureExploreCatalogSeeded().catch((e) =>
      console.warn("[explore] catalog seed:", e)
    );

    const { searchParams } = new URL(req.url);
    const q = String(searchParams.get("q") || "").trim();
    const sort = String(searchParams.get("sort") || "trending");

    const where = q
      ? and(
          eq(enrollments.visibility, "public"),
          or(
            ilike(enrollments.title, `%${q}%`),
            ilike(enrollments.summary, `%${q}%`),
            ilike(users.name, `%${q}%`)
          )
        )
      : eq(enrollments.visibility, "public");

    const order =
      sort === "new"
        ? [desc(enrollments.createdAt)]
        : [desc(enrollments.voteScore), desc(enrollments.createdAt)];

    const lessonCount = sql<number>`(
      select count(*)::int from ${lessons}
      where ${lessons.enrollmentId} = ${enrollments.id}
    )`.as("lesson_count");

    const rows = await db
      .select({
        id: enrollments.id,
        title: enrollments.title,
        summary: enrollments.summary,
        coverUrl: enrollments.coverUrl,
        accentColor: enrollments.accentColor,
        kind: enrollments.kind,
        voteScore: enrollments.voteScore,
        shareSlug: enrollments.shareSlug,
        createdAt: enrollments.createdAt,
        authorName: users.name,
        authorEmail: users.email,
        authorId: users.id,
        lessonCount,
      })
      .from(enrollments)
      .innerJoin(users, eq(users.id, enrollments.userId))
      .where(where)
      .orderBy(...order)
      .limit(80);

    let voted = new Set<string>();
    if (user?.id) {
      try {
        const myVotes = await db
          .select({ enrollmentId: courseVotes.enrollmentId })
          .from(courseVotes)
          .where(eq(courseVotes.userId, user.id));
        voted = new Set(myVotes.map((v) => v.enrollmentId));
      } catch {
        /* ignore vote query error */
      }
    }

    let courses = rows.map((r) => ({
      id: r.id,
      title: r.title,
      summary: r.summary,
      coverUrl: r.coverUrl,
      accentColor: normalizeCourseColor(r.accentColor),
      kind: r.kind,
      voteScore: r.voteScore,
      shareSlug: r.shareSlug,
      createdAt: r.createdAt,
      lessonCount: Number(r.lessonCount) || 0,
      author: r.authorName || r.authorEmail?.split("@")[0] || "Utente",
      authorId: r.authorId,
      voted: voted.has(r.id),
    }));

    if (sort === "voted") {
      courses = courses.filter((c) => c.voted);
    }

    return NextResponse.json(
      { courses },
      {
        headers: {
          "Cache-Control": user
            ? "private, max-age=30"
            : "public, s-maxage=60, stale-while-revalidate=300",
        },
      }
    );
  } catch (error) {
    console.error("[api/explore] error:", error);
    return NextResponse.json({ courses: [], error: "Impossibile caricare i percorsi" }, { status: 200 });
  }
}
