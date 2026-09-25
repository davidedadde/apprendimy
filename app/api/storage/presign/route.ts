import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { rateLimit } from "@/lib/rate-limit";
import { createPresignedUpload } from "@/lib/storage/user-s3";

const KINDS = ["video", "cover", "file", "image"] as const;
type Kind = (typeof KINDS)[number];

export async function POST(req: Request) {
  const user = await requireUser();
  if (!user) {
    return NextResponse.json({ error: "Non autenticato" }, { status: 401 });
  }

  const limited = rateLimit(`storage-presign:${user.id}`, 40);
  if (!limited.ok) {
    return NextResponse.json({ error: "Rate limit" }, { status: 429 });
  }

  const body = (await req.json()) as {
    kind?: string;
    fileName?: string;
    contentType?: string;
    contentLength?: number;
  };

  const kind = body.kind as Kind;
  if (!KINDS.includes(kind)) {
    return NextResponse.json({ error: "Tipo file non valido" }, { status: 400 });
  }

  const fileName = String(body.fileName || "").trim();
  const contentType = String(body.contentType || "application/octet-stream");
  const contentLength = Number(body.contentLength) || 0;

  if (!fileName) {
    return NextResponse.json({ error: "Nome file mancante" }, { status: 400 });
  }

  try {
    const result = await createPresignedUpload({
      userId: user.id,
      kind,
      fileName,
      contentType,
      contentLength,
    });
    return NextResponse.json(result);
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Presign fallito" },
      { status: 400 }
    );
  }
}
