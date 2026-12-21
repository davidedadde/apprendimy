import { asc, desc, eq, inArray } from "drizzle-orm";
import { redirect } from "next/navigation";
import { StudioLibrary } from "@/components/studio-library";
import { requireUser } from "@/lib/auth";
import { pickCoverPreset, youtubeCover } from "@/lib/covers";
import { db } from "@/lib/db";
import { enrollments, lessons } from "@/lib/db/schema";
import { cleanCourseTitle } from "@/lib/titles";

export default async function DashboardPage() {
  const user = await requireUser();
  if (!user) redirect("/login");

  let failed = false;
  let rows: {
    id: string;
    title: string;
    summary: string | null;
    coverUrl: string | null;
    createdAt: Date;
  }[] = [];

  try {
    rows = await db
      .select({
        id: enrollments.id,
        title: enrollments.title,
        summary: enrollments.summary,
        coverUrl: enrollments.coverUrl,
        createdAt: enrollments.createdAt,
      })
      .from(enrollments)
      .where(eq(enrollments.userId, user.id))
      .orderBy(desc(enrollments.createdAt));
  } catch (error) {
    console.error("[dashboard] query failed", error);
    rows = [];
    failed = true;
  }

  // Fast cover backfill: YouTube thumb or hash preset — never LLM/Openverse on the request path.
  const missingCoverIds = rows.filter((r) => !r.coverUrl).map((r) => r.id);
  const firstYoutubeByEnrollment = new Map<string, string | null>();

  if (missingCoverIds.length > 0) {
    try {
      const firstLessons = await db
        .select({
          enrollmentId: lessons.enrollmentId,
          youtubeId: lessons.youtubeId,
        })
        .from(lessons)
        .where(inArray(lessons.enrollmentId, missingCoverIds))
        .orderBy(asc(lessons.sortOrder));

      for (const row of firstLessons) {
        if (!firstYoutubeByEnrollment.has(row.enrollmentId)) {
          firstYoutubeByEnrollment.set(row.enrollmentId, row.youtubeId);
        }
      }
    } catch (error) {
      console.error("[dashboard] first-lesson batch failed", error);
    }
  }

  const withCovers = await Promise.all(
    rows.map(async (row) => {
      const title = cleanCourseTitle(row.title);
      let coverUrl = row.coverUrl;

      if (!coverUrl) {
        const yt = firstYoutubeByEnrollment.get(row.id);
        coverUrl = yt
          ? youtubeCover(yt)
          : pickCoverPreset(`${title}:${row.summary || ""}`);
      }

      if (title !== row.title || coverUrl !== row.coverUrl) {
        try {
          await db
            .update(enrollments)
            .set({
              ...(title !== row.title ? { title } : {}),
              ...(coverUrl !== row.coverUrl ? { coverUrl } : {}),
            })
            .where(eq(enrollments.id, row.id));
        } catch {
          /* ignore persistence; still show in UI */
        }
      }

      return { ...row, title, coverUrl };
    })
  );

  return (
    <StudioLibrary
      courses={withCovers}
      name={user?.name?.trim().split(/\s+/)[0] || ""}
      failed={failed}
    />
  );
}
