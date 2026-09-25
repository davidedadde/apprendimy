import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { tutorMessages, tutorThreads } from "@/lib/db/schema";

export async function GET() {
  const user = await requireUser();
  if (!user) {
    return NextResponse.json({ error: "Non autenticato" }, { status: 401 });
  }

  const threads = await db
    .select({
      id: tutorThreads.id,
      title: tutorThreads.title,
      createdAt: tutorThreads.createdAt,
      enrollmentId: tutorThreads.enrollmentId,
      lessonId: tutorThreads.lessonId,
    })
    .from(tutorThreads)
    .where(eq(tutorThreads.userId, user.id))
    .orderBy(desc(tutorThreads.createdAt))
    .limit(40);

  if (!threads.length) {
    return NextResponse.json({ threads: [] });
  }

  const ids = threads.map((t) => t.id);

  // First user message per thread (for title/preview) + last message for snippet
  const msgs = await db
    .select({
      threadId: tutorMessages.threadId,
      role: tutorMessages.role,
      content: tutorMessages.content,
      createdAt: tutorMessages.createdAt,
    })
    .from(tutorMessages)
    .where(inArray(tutorMessages.threadId, ids))
    .orderBy(asc(tutorMessages.createdAt));

  const firstUser = new Map<string, string>();
  const lastMsg = new Map<string, { role: string; content: string }>();
  const counts = new Map<string, number>();

  for (const m of msgs) {
    counts.set(m.threadId, (counts.get(m.threadId) || 0) + 1);
    if (m.role === "user" && !firstUser.has(m.threadId)) {
      firstUser.set(m.threadId, m.content);
    }
    lastMsg.set(m.threadId, { role: m.role, content: m.content });
  }

  // Soft-heal generic titles in the background
  const toFix = threads.filter(
    (t) =>
      (!t.title || t.title === "Tutor" || t.title === "Nuova chat") &&
      firstUser.has(t.id)
  );
  if (toFix.length) {
    void Promise.all(
      toFix.map((t) => {
        const raw = firstUser.get(t.id)!;
        const title = raw.replace(/\s+/g, " ").trim().slice(0, 48) || "Chat";
        return db
          .update(tutorThreads)
          .set({ title })
          .where(eq(tutorThreads.id, t.id));
      })
    );
  }

  const enriched = threads.map((t) => {
    const first = firstUser.get(t.id);
    const last = lastMsg.get(t.id);
    const title =
      t.title && t.title !== "Tutor" && t.title !== "Nuova chat"
        ? t.title
        : first
          ? first.replace(/\s+/g, " ").trim().slice(0, 48)
          : "Nuova chat";
    const preview = last
      ? last.content.replace(/\s+/g, " ").trim().slice(0, 90)
      : null;
    return {
      id: t.id,
      title,
      preview,
      messageCount: counts.get(t.id) || 0,
      createdAt: t.createdAt,
    };
  });

  return NextResponse.json({ threads: enriched });
}

export async function DELETE(req: Request) {
  const user = await requireUser();
  if (!user) {
    return NextResponse.json({ error: "Non autenticato" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "id richiesto" }, { status: 400 });
  }

  await db
    .delete(tutorThreads)
    .where(and(eq(tutorThreads.id, id), eq(tutorThreads.userId, user.id)));

  return NextResponse.json({ ok: true });
}
