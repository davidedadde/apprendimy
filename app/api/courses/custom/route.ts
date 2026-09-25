import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { resolveCoverUrl } from "@/lib/covers";
import { db } from "@/lib/db";
import { enrollments } from "@/lib/db/schema";
import { makeShareCode, makeShareSlug } from "@/lib/media";
import { rateLimit } from "@/lib/rate-limit";

export async function POST(req: Request) {
  const user = await requireUser();
  if (!user) {
    return NextResponse.json({ error: "Non autenticato" }, { status: 401 });
  }

  const limited = rateLimit(`custom-course:${user.id}`, 30);
  if (!limited.ok) {
    return NextResponse.json({ error: "Rate limit" }, { status: 429 });
  }

  const body = (await req.json()) as {
    title?: string;
    visibility?: "private" | "public";
  };

  const title = String(body.title || "").trim().slice(0, 120);
  if (!title) {
    return NextResponse.json({ error: "Nome obbligatorio" }, { status: 400 });
  }

  const visibility = body.visibility === "public" ? "public" : "private";
  const shareSlug = makeShareSlug(title);
  const shareCode = makeShareCode();

  const coverUrl = await resolveCoverUrl({
    userId: user.id,
    title,
    summary: "Percorso personalizzato",
    youtubeId: null,
  });

  const [row] = await db
    .insert(enrollments)
    .values({
      userId: user.id,
      sessionId: null,
      planCandidateId: null,
      title,
      summary: "Percorso personalizzato — aggiungi i tuoi video",
      coverUrl,
      kind: "custom",
      visibility,
      shareSlug,
      shareCode,
    })
    .returning({
      id: enrollments.id,
      shareSlug: enrollments.shareSlug,
      visibility: enrollments.visibility,
    });

  return NextResponse.json({
    enrollmentId: row.id,
    shareSlug: row.shareSlug,
    visibility: row.visibility,
  });
}
