import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import {
  canEditDoc,
  getDocAccess,
  tipTapToPlainPreview,
} from "@/lib/docs";
import { db } from "@/lib/db";
import { studyDocs, studyDocShares, studyDocFolders, users, type StudyDocContent } from "@/lib/db/schema";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const user = await requireUser();
  if (!user) {
    return NextResponse.json({ error: "Non autenticato" }, { status: 401 });
  }

  const access = await getDocAccess(user.id, id);
  if (!access.ok) {
    return NextResponse.json({ error: "Non trovato" }, { status: 404 });
  }

  const shares = await db
    .select({
      id: studyDocShares.id,
      role: studyDocShares.role,
      userId: users.id,
      email: users.email,
      name: users.name,
    })
    .from(studyDocShares)
    .innerJoin(users, eq(users.id, studyDocShares.sharedWithUserId))
    .where(eq(studyDocShares.docId, id));

  const [owner] = await db
    .select({ id: users.id, email: users.email, name: users.name })
    .from(users)
    .where(eq(users.id, access.doc.ownerId))
    .limit(1);

  return NextResponse.json({
    doc: {
      id: access.doc.id,
      title: access.doc.title,
      content: access.doc.content,
      plainPreview: access.doc.plainPreview,
      folderId: access.doc.folderId,
      sourceLessonId: access.doc.sourceLessonId,
      sourceEnrollmentId: access.doc.sourceEnrollmentId,
      shareSlug: access.doc.shareSlug,
      updatedAt: access.doc.updatedAt,
      createdAt: access.doc.createdAt,
      ownerId: access.doc.ownerId,
    },
    role: access.role,
    canEdit: canEditDoc(access.role),
    owner,
    shares,
  });
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const user = await requireUser();
  if (!user) {
    return NextResponse.json({ error: "Non autenticato" }, { status: 401 });
  }

  const access = await getDocAccess(user.id, id);
  if (!access.ok) {
    return NextResponse.json({ error: "Non trovato" }, { status: 404 });
  }
  if (!canEditDoc(access.role)) {
    return NextResponse.json({ error: "Sola lettura" }, { status: 403 });
  }

  let body: {
    title?: string;
    content?: StudyDocContent;
    folderId?: string | null;
    yjsState?: string | null;
  } = {};
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Body non valido" }, { status: 400 });
  }

  const patch: Partial<typeof studyDocs.$inferInsert> = {
    updatedAt: new Date(),
  };

  if (typeof body.title === "string") {
    patch.title = body.title.trim().slice(0, 200) || "Documento senza titolo";
  }
  if (body.content?.type === "doc") {
    patch.content = body.content;
    patch.plainPreview = tipTapToPlainPreview(body.content);
  }
  if (body.folderId !== undefined) {
    if (access.role !== "owner") {
      return NextResponse.json(
        { error: "Solo il proprietario può spostare il documento" },
        { status: 403 }
      );
    }
    if (body.folderId) {
      const [folder] = await db.select({ id: studyDocFolders.id }).from(studyDocFolders).where(and(eq(studyDocFolders.id, body.folderId), eq(studyDocFolders.userId, user.id))).limit(1);
      if (!folder) return NextResponse.json({ error: "Cartella non trovata" }, { status: 404 });
    }
    patch.folderId = body.folderId;
  }
  if (body.yjsState !== undefined) {
    patch.yjsState = body.yjsState;
  }

  const [row] = await db
    .update(studyDocs)
    .set(patch)
    .where(eq(studyDocs.id, id))
    .returning({
      id: studyDocs.id,
      title: studyDocs.title,
      updatedAt: studyDocs.updatedAt,
      plainPreview: studyDocs.plainPreview,
    });

  return NextResponse.json({ doc: row });
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const user = await requireUser();
  if (!user) {
    return NextResponse.json({ error: "Non autenticato" }, { status: 401 });
  }

  const access = await getDocAccess(user.id, id);
  if (!access.ok) {
    return NextResponse.json({ error: "Non trovato" }, { status: 404 });
  }
  if (access.role !== "owner") {
    return NextResponse.json(
      { error: "Solo il proprietario può eliminare" },
      { status: 403 }
    );
  }

  await db.delete(studyDocs).where(eq(studyDocs.id, id));
  return NextResponse.json({ ok: true });
}
