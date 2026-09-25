import { and, count, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  courseVotes,
  enrollments,
  lessonArtifacts,
  lessons,
  progress,
  tutorThreads,
} from "@/lib/db/schema";

export async function GET() {
  const user = await requireUser();
  if (!user) {
    return NextResponse.json({ error: "Non autenticato" }, { status: 401 });
  }

  const [
    [courses],
    [lessonRows],
    [artifacts],
    [votes],
    [done],
    [publicCourses],
    [tutors],
  ] = await Promise.all([
    db
      .select({ n: count() })
      .from(enrollments)
      .where(eq(enrollments.userId, user.id)),
    db
      .select({ n: count() })
      .from(lessons)
      .where(eq(lessons.userId, user.id)),
    db
      .select({ n: count() })
      .from(lessonArtifacts)
      .where(eq(lessonArtifacts.userId, user.id)),
    db
      .select({ n: count() })
      .from(courseVotes)
      .where(eq(courseVotes.userId, user.id)),
    db
      .select({ n: count() })
      .from(progress)
      .where(and(eq(progress.userId, user.id), eq(progress.completed, true))),
    db
      .select({ n: count() })
      .from(enrollments)
      .where(
        and(
          eq(enrollments.userId, user.id),
          eq(enrollments.visibility, "public")
        )
      ),
    db
      .select({ n: count() })
      .from(tutorThreads)
      .where(eq(tutorThreads.userId, user.id)),
  ]);

  const coursesN = Number(courses?.n) || 0;
  const lessonsN = Number(lessonRows?.n) || 0;
  const artifactsN = Number(artifacts?.n) || 0;
  const votesN = Number(votes?.n) || 0;
  const completedN = Number(done?.n) || 0;
  const publicN = Number(publicCourses?.n) || 0;
  const tutorsN = Number(tutors?.n) || 0;

  const estimatedMb = Math.max(
    0.1,
    Number(
      (
        coursesN * 0.05 +
        lessonsN * 0.02 +
        artifactsN * 0.15 +
        votesN * 0.001 +
        tutorsN * 0.08
      ).toFixed(2)
    )
  );

  return NextResponse.json({
    courses: coursesN,
    lessons: lessonsN,
    artifacts: artifactsN,
    votes: votesN,
    completedLessons: completedN,
    publicCourses: publicN,
    tutorThreads: tutorsN,
    estimatedMb,
    softLimitMb: 500,
  });
}
