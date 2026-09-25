import { asc, desc, eq } from "drizzle-orm";
import { StudioLibrary } from "@/components/studio-library";
import { requireUser } from "@/lib/auth";
import { resolveCoverUrl, youtubeCover } from "@/lib/covers";
import { db } from "@/lib/db";
import { enrollments, lessons } from "@/lib/db/schema";
import { cleanCourseTitle } from "@/lib/titles";

export default async function DashboardPage() {
  const user = await requireUser();

  let failed = false;
  let rows: {
    id: string;
    title: string;
    summary: string | null;
    coverUrl: string | null;
    createdAt: Date;
  }[] = [];

  try {
    rows = user
      ? await db
          .select({
            id: enrollments.id,
            title: enrollments.title,
            summary: enrollments.summary,
            coverUrl: enrollments.coverUrl,
            createdAt: enrollments.createdAt,
          })
          .from(enrollments)
          .where(eq(enrollments.userId, user.id))
          .orderBy(desc(enrollments.createdAt))
      : [];
  } catch (error) {
    console.error("[dashboard] query failed", error);
    rows = [];
    failed = true;
  }

  const withCovers = await Promise.all(
    rows.map(async (row) => {
      const title = cleanCourseTitle(row.title);
      if (title !== row.title) {
        try {
          await db
            .update(enrollments)
            .set({ title })
            .where(eq(enrollments.id, row.id));
        } catch {
          /* ignore */
        }
      }
      const cleaned = { ...row, title };

      if (cleaned.coverUrl) return cleaned;
      try {
        const [firstVideo] = await db
          .select({ youtubeId: lessons.youtubeId })
          .from(lessons)
          .where(eq(lessons.enrollmentId, cleaned.id))
          .orderBy(asc(lessons.sortOrder))
          .limit(1);

        const coverUrl = firstVideo?.youtubeId
          ? youtubeCover(firstVideo.youtubeId)
          : await resolveCoverUrl({
              userId: user!.id,
              title: cleaned.title,
              summary: cleaned.summary,
              youtubeId: null,
            });

        await db
          .update(enrollments)
          .set({ coverUrl })
          .where(eq(enrollments.id, cleaned.id));

        return { ...cleaned, coverUrl };
      } catch (error) {
        console.error("[dashboard] cover backfill failed", cleaned.id, error);
        return cleaned;
      }
    })
  );

  return <StudioLibrary courses={withCovers} name={user?.name?.trim().split(/\s+/)[0] || ""} failed={failed} />;
}
