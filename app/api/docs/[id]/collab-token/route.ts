import { SignJWT } from "jose";
import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { canEditDoc, getDocAccess } from "@/lib/docs";

function secretKey() {
  const raw =
    process.env.AUTH_SECRET ||
    process.env.APP_ENCRYPTION_KEY ||
    "";
  if (raw.length < 16) {
    throw new Error("AUTH_SECRET is missing or shorter than 16 characters");
  }
  return new TextEncoder().encode(raw);
}

/** Short-lived token for Docs WebSocket collab rooms. */
export async function POST(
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

  const token = await new SignJWT({
    docId: id,
    userId: user.id,
    name: user.name || user.email.split("@")[0],
    role: access.role,
    canEdit: canEditDoc(access.role),
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("2h")
    .sign(secretKey());

  const collabUrl = process.env.NEXT_PUBLIC_DOCS_COLLAB_URL || null;

  return NextResponse.json({
    token,
    collabUrl,
    room: `doc:${id}`,
    canEdit: canEditDoc(access.role),
  });
}
