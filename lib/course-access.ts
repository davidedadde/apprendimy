import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { courseShares, enrollments, lessons } from "@/lib/db/schema";

/** Owner, public course, or private share ACL. */
export async function canAccessLesson(userId: string, lessonId: string) {
  const [lesson] = await db
    .select({
      id: lessons.id,
      userId: lessons.userId,
      enrollmentId: lessons.enrollmentId,
    })
    .from(lessons)
    .where(eq(lessons.id, lessonId))
    .limit(1);

  if (!lesson) return null;
  if (lesson.userId === userId) return lesson;

  const [course] = await db
    .select({
      id: enrollments.id,
      visibility: enrollments.visibility,
      userId: enrollments.userId,
    })
    .from(enrollments)
    .where(eq(enrollments.id, lesson.enrollmentId))
    .limit(1);

  if (!course) return null;
  if (course.visibility === "public") return lesson;

  const [share] = await db
    .select({ id: courseShares.id })
    .from(courseShares)
    .where(
      and(
        eq(courseShares.enrollmentId, course.id),
        eq(courseShares.sharedWithUserId, userId)
      )
    )
    .limit(1);

  return share ? lesson : null;
}
