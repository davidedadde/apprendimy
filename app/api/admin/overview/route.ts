import { count, eq, gte, sql, sum } from "drizzle-orm";
import { NextResponse } from "next/server";
import { requireSuperAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  aiModelUsage,
  enrollments,
  lessonArtifacts,
  lessons,
  tutorThreads,
  users,
} from "@/lib/db/schema";

export async function GET() {
  const admin = await requireSuperAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Non autorizzato" }, { status: 403 });
  }

  const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

  const [
    [usersTotal],
    [usersNew],
    [usersBanned],
    [coursesTotal],
    [coursesPublic],
    [lessonsTotal],
    [artifactsTotal],
    [tutorTotal],
    [aiAgg],
  ] = await Promise.all([
    db.select({ n: count() }).from(users),
    db
      .select({ n: count() })
      .from(users)
      .where(gte(users.createdAt, weekAgo)),
    db
      .select({ n: count() })
      .from(users)
      .where(sql`${users.bannedAt} is not null`),
    db.select({ n: count() }).from(enrollments),
    db
      .select({ n: count() })
      .from(enrollments)
      .where(eq(enrollments.visibility, "public")),
    db.select({ n: count() }).from(lessons),
    db.select({ n: count() }).from(lessonArtifacts),
    db.select({ n: count() }).from(tutorThreads),
    db
      .select({
        requests: sum(aiModelUsage.requests),
        successes: sum(aiModelUsage.successes),
        failures: sum(aiModelUsage.failures),
        promptTokens: sum(aiModelUsage.promptTokens),
        completionTokens: sum(aiModelUsage.completionTokens),
      })
      .from(aiModelUsage),
  ]);

  const usersN = Number(usersTotal?.n) || 0;
  const coursesN = Number(coursesTotal?.n) || 0;
  const lessonsN = Number(lessonsTotal?.n) || 0;
  const artifactsN = Number(artifactsTotal?.n) || 0;
  const tutorsN = Number(tutorTotal?.n) || 0;

  const estimatedMb = Math.max(
    0.1,
    Number(
      (
        coursesN * 0.05 +
        lessonsN * 0.02 +
        artifactsN * 0.15 +
        tutorsN * 0.08
      ).toFixed(2)
    )
  );

  return NextResponse.json({
    users: {
      total: usersN,
      new7d: Number(usersNew?.n) || 0,
      banned: Number(usersBanned?.n) || 0,
    },
    courses: {
      total: coursesN,
      public: Number(coursesPublic?.n) || 0,
    },
    lessons: lessonsN,
    artifacts: artifactsN,
    tutorThreads: tutorsN,
    ai: {
      requests: Number(aiAgg?.requests) || 0,
      successes: Number(aiAgg?.successes) || 0,
      failures: Number(aiAgg?.failures) || 0,
      promptTokens: Number(aiAgg?.promptTokens) || 0,
      completionTokens: Number(aiAgg?.completionTokens) || 0,
    },
    estimatedMb,
  });
}
