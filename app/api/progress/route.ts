import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { progress } from "@/lib/db/schema";

export async function POST(req: Request) {
  const user = await requireUser();
  if (!user) {
    return NextResponse.json({ error: "Non autenticato" }, { status: 401 });
  }

  const body = (await req.json()) as {
    lessonId: string;
    video_percent?: number;
    last_position_seconds?: number;
    completed?: boolean;
  };

  if (!body.lessonId) {
    return NextResponse.json({ error: "lessonId mancante" }, { status: 400 });
  }

  const videoPercent =
    body.video_percent !== undefined
      ? String(body.video_percent)
      : body.completed
        ? "100"
        : "0";
  const lastPosition =
    body.last_position_seconds !== undefined
      ? String(body.last_position_seconds)
      : "0";
  const completed = Boolean(body.completed);

  const set: {
    updatedAt: Date;
    completed?: boolean;
    videoPercent?: string;
    lastPositionSeconds?: string;
  } = { updatedAt: new Date() };

  if (body.completed !== undefined) set.completed = completed;
  if (body.video_percent !== undefined || body.completed === true) {
    set.videoPercent = videoPercent;
  }
  if (body.last_position_seconds !== undefined) {
    set.lastPositionSeconds = lastPosition;
  }

  await db
    .insert(progress)
    .values({
      userId: user.id,
      lessonId: body.lessonId,
      videoPercent,
      lastPositionSeconds: lastPosition,
      completed,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: [progress.userId, progress.lessonId],
      set,
    });

  return NextResponse.json({ ok: true, completed });
}
