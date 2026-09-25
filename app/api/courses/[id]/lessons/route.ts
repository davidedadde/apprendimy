import { and, asc, eq, max } from "drizzle-orm";
import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { enrollments, lessons, courseChapters } from "@/lib/db/schema";
import { parseMediaInput } from "@/lib/media";
import { rateLimit } from "@/lib/rate-limit";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const user = await requireUser();
  if (!user) {
    return NextResponse.json({ error: "Non autenticato" }, { status: 401 });
  }

  const limited = rateLimit(`add-lesson:${user.id}`, 60);
  if (!limited.ok) {
    return NextResponse.json({ error: "Rate limit" }, { status: 429 });
  }

  const [course] = await db
    .select()
    .from(enrollments)
    .where(and(eq(enrollments.id, id), eq(enrollments.userId, user.id)))
    .limit(1);

  if (!course) {
    return NextResponse.json({ error: "Corso non trovato" }, { status: 404 });
  }
  if (course.kind !== "custom") {
    return NextResponse.json(
      { error: "Puoi aggiungere lezioni solo ai percorsi personalizzati" },
      { status: 400 }
    );
  }

  const body = (await req.json()) as {
    url?: string;
    title?: string;
    author?: string;
    chapterId?: string | null;
  };

  const parsed = parseMediaInput(String(body.url || ""));
  if (!parsed) {
    return NextResponse.json(
      { error: "Incolla un link YouTube o un URL media valido (https://…)" },
      { status: 400 }
    );
  }

  const title =
    String(body.title || "").trim().slice(0, 160) || parsed.titleHint;
  const author = String(body.author || "").trim().slice(0, 80) || null;

  let chapterId: string | null = null;
  if (body.chapterId) {
    const [ch] = await db
      .select({ id: courseChapters.id })
      .from(courseChapters)
      .where(
        and(
          eq(courseChapters.id, body.chapterId),
          eq(courseChapters.enrollmentId, id)
        )
      )
      .limit(1);
    if (!ch) {
      return NextResponse.json(
        { error: "Capitolo non valido" },
        { status: 400 }
      );
    }
    chapterId = ch.id;
  }

  const [agg] = await db
    .select({ m: max(lessons.sortOrder) })
    .from(lessons)
    .where(eq(lessons.enrollmentId, id));

  const sortOrder = (agg?.m ?? -1) + 1;

  const [lesson] = await db
    .insert(lessons)
    .values({
      enrollmentId: id,
      userId: user.id,
      chapterId,
      sortOrder,
      title,
      author,
      type: "video",
      youtubeId: parsed.youtubeId,
      sourceUrl: parsed.sourceUrl,
      description:
        parsed.kind === "youtube"
          ? "Video YouTube"
          : parsed.kind === "media"
            ? "Media esterno"
            : "Link esterno",
    })
    .returning({ id: lessons.id });

  return NextResponse.json({ lessonId: lesson.id });
}

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const user = await requireUser();
  if (!user) {
    return NextResponse.json({ error: "Non autenticato" }, { status: 401 });
  }

  const rows = await db
    .select({
      id: lessons.id,
      title: lessons.title,
      author: lessons.author,
      sortOrder: lessons.sortOrder,
      youtubeId: lessons.youtubeId,
      sourceUrl: lessons.sourceUrl,
    })
    .from(lessons)
    .where(and(eq(lessons.enrollmentId, id), eq(lessons.userId, user.id)))
    .orderBy(asc(lessons.sortOrder));

  return NextResponse.json({ lessons: rows });
}
