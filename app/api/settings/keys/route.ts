import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { encryptionReady, maskKey } from "@/lib/crypto";
import {
  deleteUserSecret,
  getUserSecret,
  setUserSecret,
} from "@/lib/user-secrets";

export async function GET() {
  const user = await requireUser();
  if (!user) {
    return NextResponse.json({ error: "Non autenticato" }, { status: 401 });
  }

  if (!encryptionReady()) {
    return NextResponse.json({
      openaiMasked: null,
      encryptionReady: false,
      error: "Cifratura non disponibile. Controlla APP_ENCRYPTION_KEY.",
    });
  }

  let openaiMasked: string | null;
  try {
    const key = await getUserSecret(user.id, "openai");
    openaiMasked = key && maskKey(key);
  } catch {
    openaiMasked = "•••• (ricollega la chiave)";
  }
  return NextResponse.json({ openaiMasked, encryptionReady: true });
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
    await setUserSecret(user.id, "openai", openaiKey);
    return NextResponse.json({
      openaiMasked: maskKey(openaiKey),
    });
  } catch (e) {
    console.error("[settings/keys] save failed", e);
    return NextResponse.json(
      { error: "Impossibile salvare la chiave. Controlla APP_ENCRYPTION_KEY." },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  const user = await requireUser();
  if (!user) {
    return NextResponse.json({ error: "Non autenticato" }, { status: 401 });
  }

  await deleteUserSecret(user.id, "openai");
  return NextResponse.json({ ok: true });
}
