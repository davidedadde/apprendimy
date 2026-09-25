import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { encryptionReady } from "@/lib/crypto";
import { rateLimit } from "@/lib/rate-limit";
import {
  clearUserStorageConfig,
  ensureBrowserUploadCors,
  getUserStorageConfig,
  getUserStoragePublic,
  parseStorageInput,
  saveUserStorageConfig,
  testUserStorage,
} from "@/lib/storage/user-s3";

export async function GET() {
  const user = await requireUser();
  if (!user) {
    return NextResponse.json({ error: "Non autenticato" }, { status: 401 });
  }

  if (!encryptionReady()) {
    return NextResponse.json({
      connected: false,
      encryptionReady: false,
      error: "Imposta APP_ENCRYPTION_KEY per salvare le credenziali storage.",
    });
  }

  const status = await getUserStoragePublic(user.id);
  return NextResponse.json({ ...status, encryptionReady: true });
}

export async function POST(req: Request) {
  const user = await requireUser();
  if (!user) {
    return NextResponse.json({ error: "Non autenticato" }, { status: 401 });
  }

  const limited = rateLimit(`storage-connect:${user.id}`, 20);
  if (!limited.ok) {
    return NextResponse.json({ error: "Rate limit" }, { status: 429 });
  }

  if (!encryptionReady()) {
    return NextResponse.json(
      { error: "Imposta APP_ENCRYPTION_KEY per cifrare le credenziali." },
      { status: 500 }
    );
  }

  const body = (await req.json()) as Record<string, unknown>;

  // Allow updating quota / public URL without re-entering secret.
  if (body.mode === "patch" && (await getUserStorageConfig(user.id))) {
    const existing = await getUserStorageConfig(user.id);
    if (!existing) {
      return NextResponse.json({ error: "Storage non collegato" }, { status: 400 });
    }
    const next = { ...existing };
    if (typeof body.quotaGb === "number") {
      next.quotaGb = Math.min(10_000, Math.max(0.1, body.quotaGb));
    }
    if (body.publicBaseUrl !== undefined) {
      try {
        next.publicBaseUrl = parseStorageInput({
          ...existing,
          publicBaseUrl: body.publicBaseUrl as string | null,
          secretAccessKey: existing.secretAccessKey,
        }).publicBaseUrl;
      } catch (e) {
        return NextResponse.json(
          { error: e instanceof Error ? e.message : "URL non valido" },
          { status: 400 }
        );
      }
    }
    await saveUserStorageConfig(user.id, next);
    const status = await getUserStoragePublic(user.id);
    return NextResponse.json(status);
  }

  if (body.mode === "cors") {
    const existing = await getUserStorageConfig(user.id);
    if (!existing) {
      return NextResponse.json({ error: "Storage non collegato" }, { status: 400 });
    }
    try {
      await ensureBrowserUploadCors(existing);
      return NextResponse.json({ ok: true, corsConfigured: true });
    } catch (e) {
      return NextResponse.json(
        {
          error:
            e instanceof Error
              ? `Impossibile impostare CORS: ${e.message.slice(0, 180)}`
              : "Impossibile impostare CORS sul bucket",
          corsConfigured: false,
        },
        { status: 400 }
      );
    }
  }

  let config;
  try {
    const existing = await getUserStorageConfig(user.id);
    const secret =
      typeof body.secretAccessKey === "string" && body.secretAccessKey.trim()
        ? body.secretAccessKey.trim()
        : existing?.secretAccessKey;
    const accessKeyId =
      typeof body.accessKeyId === "string" && body.accessKeyId.trim()
        ? body.accessKeyId.trim()
        : existing?.accessKeyId;
    if (!accessKeyId) {
      return NextResponse.json(
        { error: "Access Key ID obbligatoria" },
        { status: 400 }
      );
    }
    if (!secret) {
      return NextResponse.json(
        { error: "Secret Access Key obbligatoria" },
        { status: 400 }
      );
    }
    config = parseStorageInput({
      provider: (body.provider as string | undefined) || existing?.provider,
      endpoint: (body.endpoint as string | undefined) || existing?.endpoint,
      region: (body.region as string | undefined) || existing?.region,
      bucket: (body.bucket as string | undefined) || existing?.bucket,
      accessKeyId,
      secretAccessKey: secret,
      publicBaseUrl:
        body.publicBaseUrl !== undefined
          ? (body.publicBaseUrl as string | null)
          : existing?.publicBaseUrl,
      quotaGb:
        typeof body.quotaGb === "number" ? body.quotaGb : existing?.quotaGb,
    });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Dati non validi" },
      { status: 400 }
    );
  }

  try {
    await testUserStorage(config);
  } catch (e) {
    return NextResponse.json(
      {
        error:
          e instanceof Error
            ? `Connessione fallita: ${e.message.slice(0, 160)}`
            : "Connessione allo storage fallita",
      },
      { status: 400 }
    );
  }

  let corsOk = true;
  try {
    await ensureBrowserUploadCors(config);
  } catch {
    corsOk = false;
  }

  await saveUserStorageConfig(user.id, config);
  const status = await getUserStoragePublic(user.id);
  return NextResponse.json({
    ...status,
    corsConfigured: corsOk,
    corsHint: corsOk
      ? null
      : "Bucket collegato, ma non è stato possibile impostare CORS automaticamente. Le copertine funzionano comunque; per video grandi abilita CORS sul bucket (vedi guida in Impostazioni).",
  });
}

export async function DELETE() {
  const user = await requireUser();
  if (!user) {
    return NextResponse.json({ error: "Non autenticato" }, { status: 401 });
  }
  await clearUserStorageConfig(user.id);
  return NextResponse.json({ ok: true, connected: false });
}
