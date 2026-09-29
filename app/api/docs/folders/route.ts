import { asc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { studyDocFolders } from "@/lib/db/schema";

export async function GET() {
  const user = await requireUser();
  if (!user) {
    return NextResponse.json({ error: "Non autenticato" }, { status: 401 });
  }

  const folders = await db
    .select({
      id: studyDocFolders.id,
      name: studyDocFolders.name,
      parentId: studyDocFolders.parentId,
      createdAt: studyDocFolders.createdAt,
      updatedAt: studyDocFolders.updatedAt,
    })
    .from(studyDocFolders)
    .where(eq(studyDocFolders.userId, user.id))
    .orderBy(asc(studyDocFolders.name));

  return NextResponse.json({ folders });
}

export async function POST(req: Request) {
  const user = await requireUser();
  if (!user) {
    return NextResponse.json({ error: "Non autenticato" }, { status: 401 });
  }

  let body: { name?: string; parentId?: string | null } = {};
  try {
    body = await req.json();
  } catch {
    /* empty */
  }

  const name = String(body.name || "Nuova cartella").trim().slice(0, 80);
  if (!name) {
    return NextResponse.json({ error: "Nome richiesto" }, { status: 400 });
  }

  const [folder] = await db
    .insert(studyDocFolders)
    .values({
      userId: user.id,
      name,
      parentId: body.parentId || null,
      updatedAt: new Date(),
    })
    .returning({
      id: studyDocFolders.id,
      name: studyDocFolders.name,
      parentId: studyDocFolders.parentId,
    });

  return NextResponse.json({ folder }, { status: 201 });
}
