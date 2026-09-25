import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { tutorAttachments } from "@/lib/db/schema";
import { rateLimit } from "@/lib/rate-limit";
import {
  extractTutorAttachmentText,
  isAllowedTutorAttachment,
  TUTOR_ATTACH_MAX_BYTES,
} from "@/lib/tutor-attachments";

export async function POST(req: Request) {
  const user = await requireUser();
  if (!user) {
    return NextResponse.json({ error: "Non autenticato" }, { status: 401 });
  }

  const limited = rateLimit(`tutor-attach:${user.id}`, 20);
  if (!limited.ok) {
    return NextResponse.json(
      { error: "Troppi upload. Riprova tra un minuto." },
      { status: 429 }
    );
  }

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ error: "Form non valido" }, { status: 400 });
  }

  const file = form.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "File mancante" }, { status: 400 });
  }

  if (file.size <= 0) {
    return NextResponse.json({ error: "File vuoto" }, { status: 400 });
  }
  if (file.size > TUTOR_ATTACH_MAX_BYTES) {
    return NextResponse.json(
      { error: "File troppo grande (max 10 MB)" },
      { status: 400 }
    );
  }

  const mime = file.type || "application/octet-stream";
  const fileName = file.name || "allegato";
  if (!isAllowedTutorAttachment(mime, fileName)) {
    return NextResponse.json(
      {
        error:
          "Formato non supportato. Usa PDF, TXT, MD, CSV, JSON o immagini.",
      },
      { status: 400 }
    );
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const extracted = await extractTutorAttachmentText({
    buffer,
    mimeType: mime,
    fileName,
  });

  const [row] = await db
    .insert(tutorAttachments)
    .values({
      userId: user.id,
      fileName: fileName.slice(0, 180),
      mimeType: mime.slice(0, 120),
      byteSize: file.size,
      textContent: extracted.text,
    })
    .returning({
      id: tutorAttachments.id,
      fileName: tutorAttachments.fileName,
      mimeType: tutorAttachments.mimeType,
      byteSize: tutorAttachments.byteSize,
    });

  return NextResponse.json({
    id: row.id,
    fileName: row.fileName,
    mimeType: row.mimeType,
    byteSize: row.byteSize,
    chars: extracted.text.length,
    kind: extracted.kind,
  });
}
