import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { canAccessLesson } from "@/lib/course-access";
import {
  EMPTY_DOC,
  htmlToTipTap,
  tipTapToPlainPreview,
} from "@/lib/docs";
import { db } from "@/lib/db";
import { lessonNotes, lessons, studyDocs } from "@/lib/db/schema";

export async function POST(
  _req: Request,
  { params }: { params: Promise<{ lessonId: string }> }
) {
  const { lessonId } = await params;
  const user = await requireUser();
  if (!user) {
    return NextResponse.json({ error: "Non autenticato" }, { status: 401 });
  }

  const allowed = await canAccessLesson(user.id, lessonId);
  if (!allowed) {
    return NextResponse.json({ error: "Lezione non trovata" }, { status: 404 });
  }

  const [existing] = await db
    .select({ id: studyDocs.id })
    .from(studyDocs)
    .where(
      and(
        eq(studyDocs.ownerId, user.id),
        eq(studyDocs.sourceLessonId, lessonId)
      )
    )
    .limit(1);

  if (existing) {
    return NextResponse.json({ docId: existing.id, created: false });
  }

  const [lesson] = await db
    .select({
      id: lessons.id,
      title: lessons.title,
      enrollmentId: lessons.enrollmentId,
    })
    .from(lessons)
    .where(eq(lessons.id, lessonId))
    .limit(1);

  if (!lesson) {
    return NextResponse.json({ error: "Lezione non trovata" }, { status: 404 });
  }

  const [note] = await db
    .select({ html: lessonNotes.html })
    .from(lessonNotes)
    .where(
      and(
        eq(lessonNotes.userId, user.id),
        eq(lessonNotes.lessonId, lessonId)
      )
    )
    .limit(1);

  const content = note?.html?.trim()
    ? htmlToTipTap(note.html)
    : {
        ...EMPTY_DOC,
        content: [
          {
            type: "heading",
            attrs: { level: 1 },
            content: [{ type: "text", text: lesson.title }],
          },
          { type: "paragraph" },
        ],
      };

  const title = `Appunti · ${lesson.title}`.slice(0, 200);

  const [row] = await db
    .insert(studyDocs)
    .values({
      ownerId: user.id,
      title,
      content,
      plainPreview: tipTapToPlainPreview(content),
      sourceLessonId: lesson.id,
      sourceEnrollmentId: lesson.enrollmentId,
      shareSlug: null,
      updatedAt: new Date(),
    })
    .returning({ id: studyDocs.id });

  return NextResponse.json({ docId: row.id, created: true }, { status: 201 });
}
