import { and, eq, sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { canAccessLesson } from "@/lib/course-access";
import { db } from "@/lib/db";
import { enrollments, lessonArtifacts, lessons, progress, courseChapters } from "@/lib/db/schema";
import { createPresignedDownload } from "@/lib/storage/user-s3";

function parseCoverUrl(raw: string): string | null {
  const value = raw.trim();
  if (!value) return null;
  if (/^data:image\/(jpeg|jpg|png|webp);base64,/i.test(value)) {
    if (value.length > 450_000) throw new Error("Copertina troppo grande");
    return value;
  }
  try {
    const u = new URL(value);
    if (!/^https?:$/i.test(u.protocol)) throw new Error("bad");
    return u.toString().slice(0, 2000);
  } catch {
    throw new Error("URL copertina non valido");
  }
}

export async function GET(
  req: Request,
  { params }: { params: Promise<{ lessonId: string }> }
) {
  const { lessonId } = await params;
  const user = await requireUser();
  if (!user) {
    return NextResponse.json({ error: "Non autenticato" }, { status: 401 });
  }

  const includeTranscript =
    new URL(req.url).searchParams.get("include") === "transcript" ||
    new URL(req.url).searchParams.get("transcript") === "1";

  const allowed = await canAccessLesson(user.id, lessonId);
  if (!allowed) {
    return NextResponse.json({ error: "Non trovata" }, { status: 404 });
  }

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

  if (!lesson) {
    return NextResponse.json({ error: "Non trovata" }, { status: 404 });
  }

  const [artifact] = includeTranscript
    ? await db
        .select({
          transcript: lessonArtifacts.transcript,
          summaryMd: lessonArtifacts.summaryMd,
          status: lessonArtifacts.status,
          error: lessonArtifacts.error,
          progress: lessonArtifacts.progress,
        })
        .from(lessonArtifacts)
        .where(eq(lessonArtifacts.lessonId, lessonId))
        .limit(1)
    : await db
        .select({
          summaryMd: lessonArtifacts.summaryMd,
          status: lessonArtifacts.status,
          error: lessonArtifacts.error,
          progress: lessonArtifacts.progress,
          hasTranscript: sql<boolean>`(${lessonArtifacts.transcript} is not null and jsonb_typeof(${lessonArtifacts.transcript}) = 'array' and jsonb_array_length(${lessonArtifacts.transcript}) > 0)`,
        })
        .from(lessonArtifacts)
        .where(eq(lessonArtifacts.lessonId, lessonId))
        .limit(1);

  const [prog] = await db
    .select({
      lastPositionSeconds: progress.lastPositionSeconds,
      completed: progress.completed,
    })
    .from(progress)
    .where(
      and(eq(progress.lessonId, lessonId), eq(progress.userId, user.id))
    )
    .limit(1);

  const [course] = await db
    .select({ kind: enrollments.kind })
    .from(enrollments)
    .where(eq(enrollments.id, lesson.enrollmentId))
    .limit(1);

  let sourceUrl = lesson.sourceUrl;
  if (sourceUrl && lesson.userId) {
    try {
      const signed = await createPresignedDownload(lesson.userId, sourceUrl);
      if (signed) sourceUrl = signed;
    } catch {
      /* keep original url */
    }
  }

  const hasTranscript = includeTranscript
    ? Boolean(
        artifact &&
          "transcript" in artifact &&
          Array.isArray(artifact.transcript) &&
          artifact.transcript.length > 0
      )
    : Boolean(
        artifact && "hasTranscript" in artifact && artifact.hasTranscript
      );

  return NextResponse.json({
    progress: prog
      ? {
          last_position_seconds: Number(prog.lastPositionSeconds) || 0,
          completed: prog.completed,
        }
      : null,
    owned: lesson.userId === user.id,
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
          transcript:
            includeTranscript && "transcript" in artifact
              ? artifact.transcript
              : null,
          has_transcript: hasTranscript,
          summary_md: artifact.summaryMd,
          status: artifact.status,
          error: artifact.error,
          progress: artifact.progress,
        }
      : null,
  });
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ lessonId: string }> }
) {
  const { lessonId } = await params;
  const user = await requireUser();
  if (!user) {
    return NextResponse.json({ error: "Non autenticato" }, { status: 401 });
  }

  const [lesson] = await db
    .select({
      id: lessons.id,
      userId: lessons.userId,
      enrollmentId: lessons.enrollmentId,
      title: lessons.title,
      author: lessons.author,
      coverUrl: lessons.coverUrl,
      chapterId: lessons.chapterId,
    })
    .from(lessons)
    .where(and(eq(lessons.id, lessonId), eq(lessons.userId, user.id)))
    .limit(1);

  if (!lesson) {
    return NextResponse.json({ error: "Non trovata" }, { status: 404 });
  }

  const body = (await req.json()) as {
    title?: string;
    author?: string | null;
    coverUrl?: string | null;
    chapterId?: string | null;
  };

  const patch: Partial<typeof lessons.$inferInsert> = {};

  if (typeof body.title === "string") {
    const title = body.title.trim().slice(0, 160);
    if (!title) {
      return NextResponse.json(
        { error: "Il nome della lezione è obbligatorio" },
        { status: 400 }
      );
    }
    patch.title = title;
  }

  if (body.author !== undefined) {
    if (body.author === null) {
      patch.author = null;
    } else if (typeof body.author === "string") {
      const author = body.author.trim().slice(0, 80);
      patch.author = author || null;
    }
  }

  if (body.coverUrl !== undefined) {
    if (body.coverUrl === null || body.coverUrl === "") {
      patch.coverUrl = null;
    } else if (typeof body.coverUrl === "string") {
      try {
        patch.coverUrl = parseCoverUrl(body.coverUrl);
      } catch (e) {
        return NextResponse.json(
          { error: e instanceof Error ? e.message : "Copertina non valida" },
          { status: 400 }
        );
      }
    }
  }

  if (body.chapterId !== undefined) {
    if (body.chapterId === null || body.chapterId === "") {
      patch.chapterId = null;
    } else if (typeof body.chapterId === "string") {
      const [ch] = await db
        .select({ id: courseChapters.id })
        .from(courseChapters)
        .where(
          and(
            eq(courseChapters.id, body.chapterId),
            eq(courseChapters.enrollmentId, lesson.enrollmentId)
          )
        )
        .limit(1);
      if (!ch) {
        return NextResponse.json(
          { error: "Capitolo non valido" },
          { status: 400 }
        );
      }
      patch.chapterId = ch.id;
    }
  }

  if (!Object.keys(patch).length) {
    return NextResponse.json({
      title: lesson.title,
      author: lesson.author,
      coverUrl: lesson.coverUrl,
      chapterId: lesson.chapterId,
    });
  }

  const [updated] = await db
    .update(lessons)
    .set(patch)
    .where(eq(lessons.id, lessonId))
    .returning({
      title: lessons.title,
      author: lessons.author,
      coverUrl: lessons.coverUrl,
      chapterId: lessons.chapterId,
    });

  return NextResponse.json(updated);
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ lessonId: string }> }
) {
  const { lessonId } = await params;
  const user = await requireUser();
  if (!user) {
    return NextResponse.json({ error: "Non autenticato" }, { status: 401 });
  }

  const [lesson] = await db
    .select({
      id: lessons.id,
      enrollmentId: lessons.enrollmentId,
    })
    .from(lessons)
    .where(and(eq(lessons.id, lessonId), eq(lessons.userId, user.id)))
    .limit(1);

  if (!lesson) {
    return NextResponse.json({ error: "Non trovata" }, { status: 404 });
  }

  await db.delete(lessons).where(eq(lessons.id, lessonId));

  return NextResponse.json({ ok: true, enrollmentId: lesson.enrollmentId });
}

