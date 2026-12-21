import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { getDispensaItem } from "@/lib/dispensa";

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ slug: string }> }
) {
  const user = await requireUser();
  if (!user) {
    return NextResponse.json({ error: "Non autenticato" }, { status: 401 });
  }

  const { slug } = await ctx.params;
  const item = getDispensaItem(slug);
  if (!item) {
    return NextResponse.json({ error: "File non trovato" }, { status: 404 });
  }

  // Prefer original public PDF; otherwise send the user to the official page.
  if (!item.pdfUrl) {
    return NextResponse.redirect(item.sourceUrl, 302);
  }

  try {
    const upstream = await fetch(item.pdfUrl, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (compatible; ApprendimyDispensa/1.0; +https://apprendimy.vercel.app)",
        Accept: "application/pdf,*/*",
      },
      redirect: "follow",
      cache: "force-cache",
      next: { revalidate: 86_400 },
    });

    if (!upstream.ok) {
      return NextResponse.redirect(item.sourceUrl, 302);
    }

    const ctype = upstream.headers.get("content-type") || "";
    if (!ctype.includes("pdf") && !ctype.includes("octet-stream")) {
      return NextResponse.redirect(item.sourceUrl, 302);
    }

    const buf = await upstream.arrayBuffer();
    const filename = `${item.slug}.pdf`;
    return new NextResponse(buf, {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "private, max-age=3600",
        "X-Apprendimy-Source": item.sourceOrg,
      },
    });
  } catch (e) {
    console.error("[dispensa pdf]", e);
    return NextResponse.redirect(item.sourceUrl, 302);
  }
}
