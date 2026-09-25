import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { rateLimit } from "@/lib/rate-limit";
import { putUserObject } from "@/lib/storage/user-s3";

const KINDS = ["video", "cover", "file", "image"] as const;
type Kind = (typeof KINDS)[number];

/** Server-side upload — avoids browser → R2 CORS. Prefer for covers/images. */
export async function POST(req: Request) {
  const user = await requireUser();
  if (!user) {
    return NextResponse.json({ error: "Non autenticato" }, { status: 401 });
  }

  const limited = rateLimit(`storage-upload:${user.id}`, 30);
  if (!limited.ok) {
    return NextResponse.json({ error: "Rate limit" }, { status: 429 });
  }

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ error: "Form non valido" }, { status: 400 });
  }

  const kind = String(form.get("kind") || "") as Kind;
  if (!KINDS.includes(kind)) {
    return NextResponse.json({ error: "Tipo file non valido" }, { status: 400 });
  }

  const file = form.get("file");
  if (!(file instanceof File) || file.size <= 0) {
    return NextResponse.json({ error: "File mancante" }, { status: 400 });
  }

  const maxBytes = kind === "video" ? 100 * 1024 * 1024 : 40 * 1024 * 1024;
  if (file.size > maxBytes) {
    return NextResponse.json(
      {
        error:
          kind === "video"
            ? "Via server max 100 MB: per video più grandi serve CORS sul bucket (vedi Impostazioni)."
            : "Il file non può superare i 40 MB.",
      },
      { status: 400 }
    );
  }

  try {
    const buffer = Buffer.from(await file.arrayBuffer());
    const result = await putUserObject({
      userId: user.id,
      kind,
      fileName: file.name || "file",
      contentType: file.type || "application/octet-stream",
      body: buffer,
    });
    return NextResponse.json(result);
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Upload fallito" },
      { status: 400 }
    );
  }
}
