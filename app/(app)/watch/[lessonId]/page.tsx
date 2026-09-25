import { and, eq, sql } from "drizzle-orm";
import { notFound, redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { canAccessLesson } from "@/lib/course-access";
import { db } from "@/lib/db";
import { enrollments, lessonArtifacts, lessons, progress } from "@/lib/db/schema";
import { createPresignedDownload } from "@/lib/storage/user-s3";
import { WatchClient, type LessonPayload } from "./watch-client";

async function loadWatchPayload(
  userId: string,
  lessonId: string
): Promise<LessonPayload | null> {
  const allowed = await canAccessLesson(userId, lessonId);
  if (!allowed) return null;

  const [lesson] = await db
    .select({
      id: lessons.id,
      title: lessons.title,
      author: lessons.author,
      coverUrl: lessons.coverUrl,
      description: lessons.description,
      youtubeId: lessons.youtubeId,
      sourceUrl: lessons.sourceUrl,
      enrollmentId: lessons.enrollmentId,
      userId: lessons.userId,
    })
    .from(lessons)
    .where(eq(lessons.id, lessonId))
    .limit(1);

  if (!lesson) return null;

  const [[artifact], [prog], [course]] = await Promise.all([
    db
      .select({
        summaryMd: lessonArtifacts.summaryMd,
        status: lessonArtifacts.status,
        error: lessonArtifacts.error,
        progress: lessonArtifacts.progress,
        hasTranscript: sql<boolean>`(${lessonArtifacts.transcript} is not null and jsonb_typeof(${lessonArtifacts.transcript}) = 'array' and jsonb_array_length(${lessonArtifacts.transcript}) > 0)`,
      })
      .from(lessonArtifacts)
      .where(eq(lessonArtifacts.lessonId, lessonId))
      .limit(1),
    db
      .select({
        lastPositionSeconds: progress.lastPositionSeconds,
        completed: progress.completed,
      })
      .from(progress)
      .where(and(eq(progress.lessonId, lessonId), eq(progress.userId, userId)))
      .limit(1),
    db
      .select({ kind: enrollments.kind })
      .from(enrollments)
      .where(eq(enrollments.id, lesson.enrollmentId))
      .limit(1),
  ]);

  let sourceUrl = lesson.sourceUrl;
  if (sourceUrl && lesson.userId) {
    try {
      const signed = await createPresignedDownload(lesson.userId, sourceUrl);
      if (signed) sourceUrl = signed;
    } catch {
      /* keep */
    }
  }

  return {
    owned: lesson.userId === userId,
    progress: prog
      ? {
          last_position_seconds: Number(prog.lastPositionSeconds) || 0,
          completed: prog.completed,
        }
      : null,
    lesson: {
      id: lesson.id,
      title: lesson.title,
      author: lesson.author,
      cover_url: lesson.coverUrl,
      description: lesson.description,
      youtube_id: lesson.youtubeId,
      source_url: sourceUrl,
      enrollment_id: lesson.enrollmentId,
      course_kind: course?.kind || null,
    },
    artifact: artifact
      ? {
          transcript: null,
          has_transcript: Boolean(artifact.hasTranscript),
          summary_md: artifact.summaryMd,
          status: artifact.status,
          error: artifact.error,
          progress: artifact.progress,
        }
      : null,
  };
}

export default async function WatchPage({
  params,
}: {
  params: Promise<{ lessonId: string }>;
}) {
  const { lessonId } = await params;
  const user = await requireUser();
  if (!user) redirect("/login");

  const initial = await loadWatchPayload(user.id, lessonId);
  if (!initial) notFound();

  return <WatchClient lessonId={lessonId} initialData={initial} />;
}
