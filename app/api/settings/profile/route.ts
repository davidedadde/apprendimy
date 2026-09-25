import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import {
  normalizePreferences,
  type UserPreferences,
} from "@/lib/preferences";

export async function GET() {
  const user = await requireUser();
  if (!user) {
    return NextResponse.json({ error: "Non autenticato" }, { status: 401 });
  }

  const [row] = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      preferences: users.preferences,
      createdAt: users.createdAt,
    })
    .from(users)
    .where(eq(users.id, user.id))
    .limit(1);

  return NextResponse.json({
    id: row?.id || user.id,
    name: row?.name || user.name || "",
    email: row?.email || user.email,
    platformAi: Boolean(process.env.GROQ_API_KEY),
    preferences: normalizePreferences(row?.preferences),
    memberSince: row?.createdAt?.toISOString() || null,
  });
}

export async function POST(req: Request) {
  const user = await requireUser();
  if (!user) {
    return NextResponse.json({ error: "Non autenticato" }, { status: 401 });
  }

  const body = (await req.json()) as {
    name?: string;
    preferences?: Partial<UserPreferences>;
  };

  const patch: {
    name?: string;
    preferences?: UserPreferences;
    updatedAt: Date;
  } = { updatedAt: new Date() };

  if (typeof body.name === "string") {
    const name = body.name.trim().slice(0, 80);
    if (!name) {
      return NextResponse.json({ error: "Nome obbligatorio" }, { status: 400 });
    }
    patch.name = name;
  }

  if (body.preferences && typeof body.preferences === "object") {
    const [row] = await db
      .select({ preferences: users.preferences })
      .from(users)
      .where(eq(users.id, user.id))
      .limit(1);
    patch.preferences = normalizePreferences({
      ...normalizePreferences(row?.preferences),
      ...body.preferences,
    });
  }

  if (!patch.name && !patch.preferences) {
    return NextResponse.json({ error: "Niente da aggiornare" }, { status: 400 });
  }

  await db.update(users).set(patch).where(eq(users.id, user.id));

  return NextResponse.json({
    ok: true,
    name: patch.name,
    preferences: patch.preferences,
  });
}
