import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { quizAttempts } from "@/lib/db/schema";

export async function POST(req: Request) {
  const user = await requireUser();
  if (!user) {
    return NextResponse.json({ error: "Non autenticato" }, { status: 401 });
  }

  const body = (await req.json()) as {
    quizId: string;
    answers: unknown[];
    score: number;
  };

  await db.insert(quizAttempts).values({
    quizId: body.quizId,
    userId: user.id,
    answers: body.answers,
    score: String(body.score),
  });

  return NextResponse.json({ ok: true });
}
