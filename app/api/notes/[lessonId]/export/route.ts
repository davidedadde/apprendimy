import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { enrollments, lessonNotes, lessons } from "@/lib/db/schema";
import {
  htmlToExportBlocks,
  htmlToPlain,
  noteDownloadHtml,
} from "@/lib/notes";
import { rateLimit } from "@/lib/rate-limit";

export const maxDuration = 60;

const FORMATS = ["pdf", "docx", "html", "txt"] as const;
type Format = (typeof FORMATS)[number];

function slugify(title: string) {
  return (
    title
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 48) || "appunto"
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

  const limited = rateLimit(`notes-export:${user.id}`, 30);
  if (!limited.ok) {
    return NextResponse.json({ error: "Rate limit" }, { status: 429 });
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

  const [row] = await db
    .select({
      html: lessonNotes.html,
      lessonTitle: lessons.title,
      courseTitle: enrollments.title,
    })
    .from(lessonNotes)
    .innerJoin(lessons, eq(lessons.id, lessonNotes.lessonId))
    .innerJoin(enrollments, eq(enrollments.id, lessons.enrollmentId))
    .where(
      and(eq(lessonNotes.userId, user.id), eq(lessonNotes.lessonId, lessonId))
    )
    .limit(1);

  if (!row?.html?.trim()) {
    return NextResponse.json(
      { error: "Nessun appunto da esportare" },
      { status: 400 }
    );
  }

  const base = slugify(row.lessonTitle);
  const author = row.courseTitle || "Apprendimy";

  try {
    if (format === "html") {
      const body = noteDownloadHtml(row.lessonTitle, row.html);
      return new NextResponse(body, {
        status: 200,
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Content-Disposition": `attachment; filename="${base}.html"`,
          "Cache-Control": "no-store",
        },
      });
    }

    if (format === "txt") {
      const text = `${row.courseTitle}\n${row.lessonTitle}\n\n${htmlToPlain(row.html)}`;
      return new NextResponse(text, {
        status: 200,
        headers: {
          "Content-Type": "text/plain; charset=utf-8",
          "Content-Disposition": `attachment; filename="${base}.txt"`,
          "Cache-Control": "no-store",
        },
      });
    }

    const blocks = htmlToExportBlocks(row.html);
    if (format === "docx") {
      const { buildDocx } = await import("@/lib/export/build-docx");
      const buffer = await buildDocx({
        title: row.lessonTitle,
        author,
        blocks,
      });
      return new NextResponse(new Uint8Array(buffer), {
        status: 200,
        headers: {
          "Content-Type":
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
          "Content-Disposition": `attachment; filename="${base}.docx"`,
          "Cache-Control": "no-store",
        },
      });
    }

    const { buildPdf } = await import("@/lib/export/build-pdf");
    const buffer = await buildPdf({
      title: row.lessonTitle,
      author,
      blocks,
    });
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${base}.pdf"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (e) {
    console.error("[notes-export]", e);
    return NextResponse.json(
      {
        error: e instanceof Error ? e.message : "Esportazione fallita",
      },
      { status: 500 }
    );
  }
}
