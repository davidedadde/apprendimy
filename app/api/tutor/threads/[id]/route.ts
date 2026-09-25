import { and, asc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { tutorMessages, tutorThreads } from "@/lib/db/schema";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await requireUser();
  if (!user) {
    return NextResponse.json({ error: "Non autenticato" }, { status: 401 });
  }

  const { id } = await params;

  const [thread] = await db
    .select({
      id: tutorThreads.id,
      title: tutorThreads.title,
      createdAt: tutorThreads.createdAt,
    })
    .from(tutorThreads)
    .where(and(eq(tutorThreads.id, id), eq(tutorThreads.userId, user.id)))
    .limit(1);

  if (!thread) {
    return NextResponse.json({ error: "Thread non trovato" }, { status: 404 });
  }

  const messages = await db
    .select({
      role: tutorMessages.role,
      content: tutorMessages.content,
      createdAt: tutorMessages.createdAt,
    })
    .from(tutorMessages)
    .where(eq(tutorMessages.threadId, id))
    .orderBy(asc(tutorMessages.createdAt));

  return NextResponse.json({
    thread,
    messages: messages.map((m) => ({
      role: m.role as "user" | "assistant",
      content: m.content,
    })),
  });
}
