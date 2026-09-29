import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { getDocAccess, tipTapToHtml } from "@/lib/docs";
import { htmlToExportBlocks, htmlToPlain } from "@/lib/notes";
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
      .slice(0, 48) || "documento"
  );
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const user = await requireUser();
  if (!user) {
    return NextResponse.json({ error: "Non autenticato" }, { status: 401 });
  }

  const limited = rateLimit(`docs-export:${user.id}`, 30);
  if (!limited.ok) {
    return NextResponse.json({ error: "Rate limit" }, { status: 429 });
  }

  const access = await getDocAccess(user.id, id);
  if (!access.ok) {
    return NextResponse.json({ error: "Non trovato" }, { status: 404 });
  }

  let format: Format = "pdf";
  try {
    const body = (await req.json()) as { format?: string };
    if (FORMATS.includes(body.format as Format)) {
      format = body.format as Format;
    }
  } catch {
    /* default */
  }

  const html = tipTapToHtml(access.doc.content);
  const base = slugify(access.doc.title);
  const author = user.name || user.email;

  try {
    if (format === "html") {
      const safeTitle = access.doc.title.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
      const body = `<!DOCTYPE html><html lang="it"><head><meta charset="utf-8"><title>${safeTitle}</title></head><body><h1>${safeTitle}</h1>${html}</body></html>`;
      return new NextResponse(body, {
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Content-Disposition": `attachment; filename="${base}.html"`,
          "Cache-Control": "no-store",
        },
      });
    }

    if (format === "txt") {
      const text = `${access.doc.title}\n\n${htmlToPlain(html)}`;
      return new NextResponse(text, {
        headers: {
          "Content-Type": "text/plain; charset=utf-8",
          "Content-Disposition": `attachment; filename="${base}.txt"`,
          "Cache-Control": "no-store",
        },
      });
    }

    const blocks = htmlToExportBlocks(html);
    if (format === "docx") {
      const { buildDocx } = await import("@/lib/export/build-docx");
      const buffer = await buildDocx({
        title: access.doc.title,
        author,
        blocks,
      });
      return new NextResponse(new Uint8Array(buffer), {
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
      title: access.doc.title,
      author,
      blocks,
    });
    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${base}.pdf"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (e) {
    console.error("[docs-export]", e);
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Esportazione fallita" },
      { status: 500 }
    );
  }
}
