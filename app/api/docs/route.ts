import { and, desc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import {
  EMPTY_DOC,
  tipTapToPlainPreview,
} from "@/lib/docs";
import { db } from "@/lib/db";
import { studyDocShares, studyDocFolders, studyDocs, type StudyDocContent } from "@/lib/db/schema";

export async function GET() {
  const user = await requireUser();
  if (!user) {
    return NextResponse.json({ error: "Non autenticato" }, { status: 401 });
  }

  const owned = await db
    .select({
      id: studyDocs.id,
      title: studyDocs.title,
      plainPreview: studyDocs.plainPreview,
      folderId: studyDocs.folderId,
      sourceLessonId: studyDocs.sourceLessonId,
      updatedAt: studyDocs.updatedAt,
      createdAt: studyDocs.createdAt,
      ownerId: studyDocs.ownerId,
    })
    .from(studyDocs)
    .where(eq(studyDocs.ownerId, user.id))
    .orderBy(desc(studyDocs.updatedAt));

  const sharedRows = await db
    .select({
      id: studyDocs.id,
      title: studyDocs.title,
      plainPreview: studyDocs.plainPreview,
      folderId: studyDocs.folderId,
      sourceLessonId: studyDocs.sourceLessonId,
      updatedAt: studyDocs.updatedAt,
      createdAt: studyDocs.createdAt,
      ownerId: studyDocs.ownerId,
      role: studyDocShares.role,
    })
    .from(studyDocShares)
    .innerJoin(studyDocs, eq(studyDocs.id, studyDocShares.docId))
    .where(eq(studyDocShares.sharedWithUserId, user.id))
    .orderBy(desc(studyDocs.updatedAt));

  return NextResponse.json({
    owned: owned.map((d) => ({ ...d, role: "owner" as const })),
    shared: sharedRows.map((d) => ({
      ...d,
      role: d.role === "view" ? ("view" as const) : ("edit" as const),
    })),
  });
}

export async function POST(req: Request) {
  const user = await requireUser();
  if (!user) {
    return NextResponse.json({ error: "Non autenticato" }, { status: 401 });
  }

  let body: {
    title?: string;
    folderId?: string | null;
    sourceLessonId?: string | null;
    sourceEnrollmentId?: string | null;
    content?: StudyDocContent;
  } = {};
  try {
    body = await req.json();
  } catch {
    /* empty */
  }

  const title = String(body.title || "Documento senza titolo").slice(0, 200);
  const content = body.content?.type === "doc" ? body.content : EMPTY_DOC;

  if (body.folderId) {
    const [folder] = await db.select({ id: studyDocFolders.id }).from(studyDocFolders).where(and(eq(studyDocFolders.id, body.folderId), eq(studyDocFolders.userId, user.id))).limit(1);
    if (!folder) return NextResponse.json({ error: "Cartella non trovata" }, { status: 404 });
  }
  const [row] = await db
    .insert(studyDocs)
    .values({
      ownerId: user.id,
      folderId: body.folderId || null,
      title,
      content,
      plainPreview: tipTapToPlainPreview(content),
      sourceLessonId: body.sourceLessonId || null,
      sourceEnrollmentId: body.sourceEnrollmentId || null,
      shareSlug: null,
      updatedAt: new Date(),
    })
    .returning({
      id: studyDocs.id,
      title: studyDocs.title,
    });

  return NextResponse.json({ doc: row }, { status: 201 });
}
