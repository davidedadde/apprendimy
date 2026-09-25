import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { canAccessLesson } from "@/lib/course-access";
import { db } from "@/lib/db";
import { lessonArtifacts, lessons } from "@/lib/db/schema";
import {
  parseMarkdownBlocks,
  planEssentialImages,
  resolveEssentialImages,
  weaveImages,
} from "@/lib/export/summary-images";
import { rateLimit } from "@/lib/rate-limit";

export const maxDuration = 120;

const FORMATS = ["pdf", "docx", "pptx"] as const;
type Format = (typeof FORMATS)[number];

function slugify(title: string) {
  return (
    title
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 48) || "riassunto"
  );
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ lessonId: string }> }
) {
  const { lessonId } = await params;
  const user = await requireUser();
  if (!user) {
    return NextResponse.json({ error: "Non autenticato" }, { status: 401 });
  }

  const limited = rateLimit(`export:${user.id}`, 20);
  if (!limited.ok) {
    return NextResponse.json({ error: "Rate limit" }, { status: 429 });
  }

  const allowed = await canAccessLesson(user.id, lessonId);
  if (!allowed) {
    return NextResponse.json({ error: "Non trovata" }, { status: 404 });
  }

  let format: Format = "pdf";
  try {
    const body = (await req.json()) as { format?: string };
    if (FORMATS.includes(body.format as Format)) {
      format = body.format as Format;
    }
  } catch {
    /* default pdf */
  }

  const [lesson] = await db
    .select({
      title: lessons.title,
      author: lessons.author,
    })
    .from(lessons)
    .where(eq(lessons.id, lessonId))
    .limit(1);

  const [artifact] = await db
    .select({ summaryMd: lessonArtifacts.summaryMd })
    .from(lessonArtifacts)
    .where(eq(lessonArtifacts.lessonId, lessonId))
    .limit(1);

  if (!lesson || !artifact?.summaryMd) {
    return NextResponse.json(
      { error: "Nessun riassunto da esportare" },
      { status: 400 }
    );
  }

  try {
    // Image planning is best-effort: never block the export if the model is busy.
    let images: Awaited<ReturnType<typeof resolveEssentialImages>> = [];
    try {
      const planned = await planEssentialImages(
        user.id,
        lesson.title,
        artifact.summaryMd
      );
      if (planned.length) {
        images = await resolveEssentialImages(planned);
      }
    } catch (e) {
      console.warn(
        "[export] images skipped:",
        e instanceof Error ? e.message.slice(0, 160) : e
      );
    }

    const blocks = weaveImages(
      parseMarkdownBlocks(artifact.summaryMd),
      images
    );

    let buffer: Buffer;
    let mime: string;
    let ext: string;

    if (format === "docx") {
      const { buildDocx } = await import("@/lib/export/build-docx");
      buffer = await buildDocx({
        title: lesson.title,
        author: lesson.author,
        blocks,
      });
      mime =
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
      ext = "docx";
    } else if (format === "pptx") {
      const { buildPptx } = await import("@/lib/export/build-pptx");
      buffer = await buildPptx({
        title: lesson.title,
        author: lesson.author,
        blocks,
      });
      mime =
        "application/vnd.openxmlformats-officedocument.presentationml.presentation";
      ext = "pptx";
    } else {
      const { buildPdf } = await import("@/lib/export/build-pdf");
      buffer = await buildPdf({
        title: lesson.title,
        author: lesson.author,
        blocks,
      });
      mime = "application/pdf";
      ext = "pdf";
    }

    const filename = `${slugify(lesson.title)}.${ext}`;
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": mime,
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
        "X-Apprendimy-Images": String(images.length),
      },
    });
  } catch (e) {
    console.error("[export]", e);
    return NextResponse.json(
      {
        error:
          e instanceof Error ? e.message : "Esportazione fallita",
      },
      { status: 500 }
    );
  }
}
