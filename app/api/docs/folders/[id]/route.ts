import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { studyDocFolders, studyDocs } from "@/lib/db/schema";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const user = await requireUser();
  if (!user) {
    return NextResponse.json({ error: "Non autenticato" }, { status: 401 });
  }

  let body: { name?: string; parentId?: string | null } = {};
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Body non valido" }, { status: 400 });
  }

  const patch: Partial<typeof studyDocFolders.$inferInsert> = {
    updatedAt: new Date(),
  };
  if (typeof body.name === "string") {
    patch.name = body.name.trim().slice(0, 80) || "Cartella";
  }
  if (body.parentId !== undefined) {
    patch.parentId = body.parentId;
  }

  const [folder] = await db
    .update(studyDocFolders)
    .set(patch)
    .where(
      and(eq(studyDocFolders.id, id), eq(studyDocFolders.userId, user.id))
    )
    .returning({
      id: studyDocFolders.id,
      name: studyDocFolders.name,
      parentId: studyDocFolders.parentId,
    });

  if (!folder) {
    return NextResponse.json({ error: "Non trovata" }, { status: 404 });
  }
  return NextResponse.json({ folder });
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

  // Move docs out of folder before delete
  await db
    .update(studyDocs)
    .set({ folderId: null, updatedAt: new Date() })
    .where(and(eq(studyDocs.folderId, id), eq(studyDocs.ownerId, user.id)));

  const deleted = await db
    .delete(studyDocFolders)
    .where(
      and(eq(studyDocFolders.id, id), eq(studyDocFolders.userId, user.id))
    )
    .returning({ id: studyDocFolders.id });

  if (!deleted.length) {
    return NextResponse.json({ error: "Non trovata" }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
