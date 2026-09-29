import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { getDocAccess, newDocShareSlug } from "@/lib/docs";
import { db } from "@/lib/db";
import { studyDocShares, studyDocs, users } from "@/lib/db/schema";

export async function POST(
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
  if (access.role !== "owner") {
    return NextResponse.json(
      { error: "Solo il proprietario può condividere" },
      { status: 403 }
    );
  }

  let body: { email?: string; role?: string } = {};
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Body non valido" }, { status: 400 });
  }

  const email = String(body.email || "")
    .toLowerCase()
    .trim();
  if (body.role !== "view" && body.role !== "edit") {
    return NextResponse.json({ error: "Permesso non valido" }, { status: 400 });
  }
  const role = body.role;
  if (!email) {
    return NextResponse.json({ error: "Email richiesta" }, { status: 400 });
  }

  const [target] = await db
    .select({ id: users.id, email: users.email, name: users.name })
    .from(users)
    .where(eq(users.email, email))
    .limit(1);

  if (!target) {
    return NextResponse.json(
      { error: "Utente Apprendimy non trovato con questa email" },
      { status: 404 }
    );
  }
  if (target.id === user.id) {
    return NextResponse.json(
      { error: "Non puoi condividere con te stesso" },
      { status: 400 }
    );
  }

  const [existing] = await db
    .select({ id: studyDocShares.id })
    .from(studyDocShares)
    .where(
      and(
        eq(studyDocShares.docId, id),
        eq(studyDocShares.sharedWithUserId, target.id)
      )
    )
    .limit(1);

  if (existing) {
    await db
      .update(studyDocShares)
      .set({ role })
      .where(eq(studyDocShares.id, existing.id));
  } else {
    await db.insert(studyDocShares).values({
      docId: id,
      sharedWithUserId: target.id,
      role,
    });
  }

  const [doc] = await db
    .select({ shareSlug: studyDocs.shareSlug })
    .from(studyDocs)
    .where(eq(studyDocs.id, id))
    .limit(1);

  return NextResponse.json({
    share: {
      userId: target.id,
      email: target.email,
      name: target.name,
      role,
    },
    shareSlug: doc?.shareSlug || null,
  });
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const user = await requireUser();
  if (!user) {
    return NextResponse.json({ error: "Non autenticato" }, { status: 401 });
  }

  const access = await getDocAccess(user.id, id);
  if (!access.ok || access.role !== "owner") {
    return NextResponse.json({ error: "Non autorizzato" }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const userId = searchParams.get("userId");
  if (!userId) {
    return NextResponse.json({ error: "userId richiesto" }, { status: 400 });
  }

  await db
    .delete(studyDocShares)
    .where(
      and(
        eq(studyDocShares.docId, id),
        eq(studyDocShares.sharedWithUserId, userId)
      )
    );

  return NextResponse.json({ ok: true });
}

/** Link access is a deliberate owner action, independent of personal invitations. */
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "Non autenticato" }, { status: 401 });
  const access = await getDocAccess(user.id, id);
  if (!access.ok || access.role !== "owner") return NextResponse.json({ error: "Solo il proprietario può gestire il link" }, { status: 403 });
  let body: { enabled?: boolean };
  try { body = await req.json(); } catch { return NextResponse.json({ error: "Richiesta non valida" }, { status: 400 }); }
  if (typeof body.enabled !== "boolean") return NextResponse.json({ error: "Stato del link non valido" }, { status: 400 });
  const shareSlug = body.enabled ? access.doc.shareSlug || newDocShareSlug(access.doc.title) : null;
  await db.update(studyDocs).set({ shareSlug }).where(eq(studyDocs.id, id));
  return NextResponse.json({ shareSlug });
}
