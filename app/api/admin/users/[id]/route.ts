import { and, count, desc, eq, sum } from "drizzle-orm";
import { NextResponse } from "next/server";
import { requireSuperAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  aiModelUsage,
  enrollments,
  lessonArtifacts,
  lessonNotes,
  lessons,
  progress,
  tutorThreads,
  users,
} from "@/lib/db/schema";
import { getUserStoragePublic } from "@/lib/storage/user-s3";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Ctx) {
  const admin = await requireSuperAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Non autorizzato" }, { status: 403 });
  }

  const { id } = await params;

  const [user] = await db
    .select({
      id: users.id,
      email: users.email,
      name: users.name,
      role: users.role,
      bannedAt: users.bannedAt,
      banReason: users.banReason,
      createdAt: users.createdAt,
      updatedAt: users.updatedAt,
    })
    .from(users)
    .where(eq(users.id, id))
    .limit(1);

  if (!user) {
    return NextResponse.json({ error: "Utente non trovato" }, { status: 404 });
  }

  const [
    [courses],
    [publicCourses],
    [lessonRows],
    [artifacts],
    [notes],
    [tutors],
    [done],
    [aiAgg],
    recentCourses,
  ] = await Promise.all([
    db
      .select({ n: count() })
      .from(enrollments)
      .where(eq(enrollments.userId, id)),
    db
      .select({ n: count() })
      .from(enrollments)
      .where(
        and(eq(enrollments.userId, id), eq(enrollments.visibility, "public"))
      ),
    db.select({ n: count() }).from(lessons).where(eq(lessons.userId, id)),
    db
      .select({ n: count() })
      .from(lessonArtifacts)
      .where(eq(lessonArtifacts.userId, id)),
    db
      .select({ n: count() })
      .from(lessonNotes)
      .where(eq(lessonNotes.userId, id)),
    db
      .select({ n: count() })
      .from(tutorThreads)
      .where(eq(tutorThreads.userId, id)),
    db
      .select({ n: count() })
      .from(progress)
      .where(and(eq(progress.userId, id), eq(progress.completed, true))),
    db
      .select({
        requests: sum(aiModelUsage.requests),
        successes: sum(aiModelUsage.successes),
        failures: sum(aiModelUsage.failures),
        promptTokens: sum(aiModelUsage.promptTokens),
        completionTokens: sum(aiModelUsage.completionTokens),
      })
      .from(aiModelUsage)
      .where(eq(aiModelUsage.userId, id)),
    db
      .select({
        id: enrollments.id,
        title: enrollments.title,
        kind: enrollments.kind,
        visibility: enrollments.visibility,
        createdAt: enrollments.createdAt,
      })
      .from(enrollments)
      .where(eq(enrollments.userId, id))
      .orderBy(desc(enrollments.createdAt))
      .limit(8),
  ]);

  let storage = null;
  try {
    storage = await getUserStoragePublic(id);
  } catch {
    storage = null;
  }

  return NextResponse.json({
    user,
    stats: {
      courses: Number(courses?.n) || 0,
      publicCourses: Number(publicCourses?.n) || 0,
      lessons: Number(lessonRows?.n) || 0,
      artifacts: Number(artifacts?.n) || 0,
      notes: Number(notes?.n) || 0,
      tutorThreads: Number(tutors?.n) || 0,
      completedLessons: Number(done?.n) || 0,
      ai: {
        requests: Number(aiAgg?.requests) || 0,
        successes: Number(aiAgg?.successes) || 0,
        failures: Number(aiAgg?.failures) || 0,
        promptTokens: Number(aiAgg?.promptTokens) || 0,
        completionTokens: Number(aiAgg?.completionTokens) || 0,
      },
    },
    recentCourses,
    storage: storage
      ? {
          connected: storage.connected,
          ok: storage.ok,
          provider: storage.provider,
          bucket: storage.bucket,
          usedMb: storage.usedMb,
          quotaGb: storage.quotaGb,
          objectCount: storage.objectCount,
          error: storage.error,
        }
      : null,
  });
}
