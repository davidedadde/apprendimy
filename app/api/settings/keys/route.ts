import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { encryptSecret, maskKey, decryptSecret } from "@/lib/crypto";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";

export async function GET() {
  const user = await requireUser();
  if (!user) {
    return NextResponse.json({ error: "Non autenticato" }, { status: 401 });
  }

  try {
    const [profile] = await db
      .select({ encryptedApiKeys: users.encryptedApiKeys })
      .from(users)
      .where(eq(users.id, user.id))
      .limit(1);

    const keys = profile?.encryptedApiKeys || {};
    let openaiMasked: string | null = null;

    if (keys.openai) {
      try {
        openaiMasked = maskKey(decryptSecret(keys.openai));
      } catch {
        openaiMasked = "•••• (ricollega la chiave)";
      }
    }

    // Drop legacy Gemini keys from the profile payload (no longer supported).
    if (keys.gemini) {
      const next = { ...keys };
      delete next.gemini;
      await db
        .update(users)
        .set({ encryptedApiKeys: next, updatedAt: new Date() })
        .where(eq(users.id, user.id));
    }

    return NextResponse.json({
      openaiMasked,
      encryptionReady: true,
    });
  } catch (e) {
    return NextResponse.json({
      openaiMasked: null,
      encryptionReady: false,
      error:
        e instanceof Error
          ? e.message
          : "Cifratura non disponibile. Controlla APP_ENCRYPTION_KEY.",
    });
  }
}

export async function POST(req: Request) {
  const user = await requireUser();
  if (!user) {
    return NextResponse.json({ error: "Non autenticato" }, { status: 401 });
  }

  const body = (await req.json()) as {
    openaiKey?: string;
  };

  const openaiKey = body.openaiKey?.trim();

  if (!openaiKey || openaiKey.length < 10) {
    return NextResponse.json({ error: "Chiave non valida" }, { status: 400 });
  }

  try {
    const [profile] = await db
      .select({ encryptedApiKeys: users.encryptedApiKeys })
      .from(users)
      .where(eq(users.id, user.id))
      .limit(1);

    const next = { ...(profile?.encryptedApiKeys || {}) };
    delete next.gemini;
    next.openai = encryptSecret(openaiKey);

    await db
      .update(users)
      .set({ encryptedApiKeys: next, updatedAt: new Date() })
      .where(eq(users.id, user.id));

    return NextResponse.json({
      openaiMasked: maskKey(openaiKey),
    });
  } catch (e) {
    return NextResponse.json(
      {
        error:
          e instanceof Error
            ? e.message
            : "Impossibile cifrare. Imposta APP_ENCRYPTION_KEY.",
      },
      { status: 500 }
    );
  }
}

export async function DELETE(req: Request) {
  const user = await requireUser();
  if (!user) {
    return NextResponse.json({ error: "Non autenticato" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const provider = searchParams.get("provider") || "openai";

  const [profile] = await db
    .select({ encryptedApiKeys: users.encryptedApiKeys })
    .from(users)
    .where(eq(users.id, user.id))
    .limit(1);

  const next = { ...(profile?.encryptedApiKeys || {}) };
  if (provider === "openai") delete next.openai;
  delete next.gemini;

  await db
    .update(users)
    .set({ encryptedApiKeys: next, updatedAt: new Date() })
    .where(eq(users.id, user.id));

  return NextResponse.json({ ok: true });
}
