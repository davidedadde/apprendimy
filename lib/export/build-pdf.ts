import fontkitMod from "@pdf-lib/fontkit";
import { PDFDocument, rgb, StandardFonts, type PDFFont, type PDFPage } from "pdf-lib";
import type { MdBlock } from "@/lib/export/summary-images";
import { stripMdInline } from "@/lib/export/summary-images";

const PAGE_W = 595;
const PAGE_H = 842;
const MARGIN_X = 54;
const MARGIN_TOP = 64;
const MARGIN_BOTTOM = 64;
const CONTENT_W = PAGE_W - MARGIN_X * 2;

/** Apprendimy print palette — readable on paper, brand-forward. */
const C = {
  ink: rgb(0.09, 0.11, 0.08),
  body: rgb(0.22, 0.26, 0.2),
  muted: rgb(0.45, 0.5, 0.42),
  faint: rgb(0.62, 0.66, 0.58),
  accent: rgb(0.55, 0.72, 0.22),
  rule: rgb(0.88, 0.9, 0.84),
  paperBand: rgb(0.96, 0.97, 0.93),
};

function resolveFontkit() {
  const mod = fontkitMod as unknown as {
    create?: (buf: Uint8Array) => unknown;
    default?: { create?: (buf: Uint8Array) => unknown };
  };
  if (typeof mod?.create === "function") return mod;
  if (typeof mod?.default?.create === "function") return mod.default;
  throw new Error("fontkit.create non disponibile");
}

const fontCache = new Map<string, Uint8Array>();

async function loadFontBytes(weight: "Regular" | "Bold"): Promise<Uint8Array | null> {
  const cached = fontCache.get(weight);
  if (cached) return cached;
  const urls = [
    `https://cdn.jsdelivr.net/gh/googlefonts/noto-fonts@main/hinted/ttf/NotoSans/NotoSans-${weight}.ttf`,
    `https://github.com/googlefonts/noto-fonts/raw/main/hinted/ttf/NotoSans/NotoSans-${weight}.ttf`,
  ];
  for (const url of urls) {
    try {
      const res = await fetch(url);
      if (!res.ok) continue;
      const buf = new Uint8Array(await res.arrayBuffer());
      if (buf.byteLength > 10_000) {
        fontCache.set(weight, buf);
        return buf;
      }
    } catch {
      /* try next */
    }
  }
  return null;
}

function wrapText(
  text: string,
  font: PDFFont,
  size: number,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (font.widthOfTextAtSize(next, size) <= maxWidth) {
      line = next;
    } else {
      if (line) lines.push(line);
      if (font.widthOfTextAtSize(w, size) <= maxWidth) {
        line = w;
      } else {
        // Hard-break oversized tokens
        let chunk = "";
        for (const ch of w) {
          const trial = chunk + ch;
          if (font.widthOfTextAtSize(trial, size) <= maxWidth) chunk = trial;
          else {
            if (chunk) lines.push(chunk);
            chunk = ch;
          }
        }
        line = chunk;
      }
    }
  }
  if (line) lines.push(line);
  return lines.length ? lines : [""];
}

function safeText(text: string, unicode: boolean) {
  const t = stripMdInline(text);
  if (unicode) return t;
  return t.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function formatExportDate() {
  try {
    return new Intl.DateTimeFormat("it-IT", {
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

function drawPageChrome(page: PDFPage, isFirst: boolean) {
  // Top accent ribbon
  page.drawRectangle({
    x: 0,
    y: PAGE_H - 8,
    width: PAGE_W,
    height: 8,
    color: C.accent,
  });
  if (isFirst) {
    page.drawRectangle({
      x: 0,
      y: PAGE_H - 52,
      width: PAGE_W,
      height: 44,
      color: C.paperBand,
    });
  }
}

export async function buildPdf(opts: {
  title: string;
  author?: string | null;
  blocks: MdBlock[];
}): Promise<Buffer> {
  const doc = await PDFDocument.create();
  doc.setTitle(opts.title);
  doc.setAuthor(opts.author || "Apprendimy");
  doc.setCreator("Apprendimy");
  doc.setProducer("Apprendimy");

  let font: PDFFont;
  let fontBold: PDFFont;
  let unicode = true;
  try {
    const fk = resolveFontkit();
    doc.registerFontkit(fk as Parameters<typeof doc.registerFontkit>[0]);
    const [regBytes, boldBytes] = await Promise.all([
      loadFontBytes("Regular"),
      loadFontBytes("Bold"),
    ]);
    if (!regBytes) throw new Error("font bytes missing");
    font = await doc.embedFont(regBytes, { subset: true });
    fontBold = boldBytes
      ? await doc.embedFont(boldBytes, { subset: true })
      : font;
  } catch (e) {
    console.warn(
      "[pdf] custom font unavailable, using Helvetica:",
      e instanceof Error ? e.message : e
    );
    font = await doc.embedFont(StandardFonts.Helvetica);
    fontBold = await doc.embedFont(StandardFonts.HelveticaBold);
    unicode = false;
  }

  let page = doc.addPage([PAGE_W, PAGE_H]);
  drawPageChrome(page, true);
  let y = PAGE_H - MARGIN_TOP;

  const newPage = () => {
    page = doc.addPage([PAGE_W, PAGE_H]);
    drawPageChrome(page, false);
    y = PAGE_H - MARGIN_TOP - 8;
  };

  const ensure = (need: number) => {
    if (y - need < MARGIN_BOTTOM) newPage();
  };

  const drawLines = (
    text: string,
    size: number,
    color: ReturnType<typeof rgb>,
    leading: number,
    gapAfter: number,
    useBold = false,
    indent = 0
  ) => {
    const f = useBold ? fontBold : font;
    const lines = wrapText(
      safeText(text, unicode),
      f,
      size,
      CONTENT_W - indent
    );
    for (const ln of lines) {
      ensure(leading);
      page.drawText(ln, {
        x: MARGIN_X + indent,
        y: y - size,
        size,
        font: f,
        color,
      });
      y -= leading;
    }
    y -= gapAfter;
  };

  // —— Cover header ——
  const brand = "APPRENDIMY";
  page.drawText(brand, {
    x: MARGIN_X,
    y: y - 10,
    size: 9,
    font: fontBold,
    color: C.accent,
  });
  const brandW = fontBold.widthOfTextAtSize(brand, 9);
  page.drawText("  ·  Riassunto di studio", {
    x: MARGIN_X + brandW,
    y: y - 10,
    size: 9,
    font,
    color: C.muted,
  });
  y -= 28;

  // Title
  drawLines(opts.title, 24, C.ink, 30, 6, true);
  page.drawRectangle({
    x: MARGIN_X,
    y: y + 2,
    width: 48,
    height: 3,
    color: C.accent,
  });
  y -= 16;

  const metaBits = [
    opts.author ? safeText(opts.author, unicode) : null,
    formatExportDate(),
  ].filter(Boolean) as string[];
  if (metaBits.length) {
    drawLines(metaBits.join("  ·  "), 10, C.muted, 14, 22);
  } else {
    y -= 10;
  }

  for (const b of opts.blocks) {
    if (b.type === "h2") {
      y -= 14;
      ensure(40);
      // Soft section band
      const headingLines = wrapText(
        safeText(b.text, unicode),
        fontBold,
        15,
        CONTENT_W - 14
      );
      const bandH = headingLines.length * 20 + 16;
      ensure(bandH + 8);
      page.drawRectangle({
        x: MARGIN_X - 8,
        y: y - bandH + 4,
        width: CONTENT_W + 16,
        height: bandH,
        color: C.paperBand,
      });
      page.drawRectangle({
        x: MARGIN_X - 8,
        y: y - bandH + 4,
        width: 3,
        height: bandH,
        color: C.accent,
      });
      y -= 10;
      for (const ln of headingLines) {
        page.drawText(ln, {
          x: MARGIN_X + 10,
          y: y - 15,
          size: 15,
          font: fontBold,
          color: C.ink,
        });
        y -= 20;
      }
      y -= 10;
    } else if (b.type === "h3") {
      y -= 8;
      drawLines(b.text, 12.5, C.ink, 17, 8, true);
    } else if (b.type === "p") {
      drawLines(b.text, 10.5, C.body, 15.5, 11);
    } else if (b.type === "ul") {
      for (const item of b.items) {
        const f = font;
        const size = 10.5;
        const leading = 15.5;
        const bulletIndent = 14;
        const lines = wrapText(
          safeText(item, unicode),
          f,
          size,
          CONTENT_W - bulletIndent - 8
        );
        for (let i = 0; i < lines.length; i++) {
          ensure(leading);
          if (i === 0) {
            page.drawCircle({
              x: MARGIN_X + 4,
              y: y - size / 2 - 1,
              size: 2.2,
              color: C.accent,
            });
          }
          page.drawText(lines[i], {
            x: MARGIN_X + bulletIndent,
            y: y - size,
            size,
            font: f,
            color: C.body,
          });
          y -= leading;
        }
        y -= 3;
      }
      y -= 8;
    } else if (b.type === "image") {
      try {
        const embed = b.mimeType.includes("png")
          ? await doc.embedPng(b.bytes)
          : await doc.embedJpg(b.bytes);
        const maxW = CONTENT_W;
        const maxH = 210;
        const scale = Math.min(maxW / embed.width, maxH / embed.height, 1);
        const w = embed.width * scale;
        const h = embed.height * scale;
        const framePad = 8;
        const captionReserve = b.credit ? 36 : 24;
        ensure(h + framePad * 2 + captionReserve + 16);
        const x = MARGIN_X + (CONTENT_W - w) / 2;
        // Soft frame
        page.drawRectangle({
          x: x - framePad,
          y: y - h - framePad,
          width: w + framePad * 2,
          height: h + framePad * 2,
          color: C.paperBand,
          borderColor: C.rule,
          borderWidth: 0.75,
        });
        page.drawImage(embed, { x, y: y - h, width: w, height: h });
        y -= h + framePad + 10;
        drawLines(b.caption, 9, C.muted, 12, 2, false);
        if (b.credit) {
          drawLines(b.credit, 7.5, C.faint, 10, 14);
        } else {
          y -= 10;
        }
      } catch {
        /* skip unsupported image */
      }
    }
  }

  // Footers on every page
  const pages = doc.getPages();
  const total = pages.length;
  for (let i = 0; i < total; i++) {
    const p = pages[i];
    p.drawRectangle({
      x: MARGIN_X,
      y: 36,
      width: CONTENT_W,
      height: 0.6,
      color: C.rule,
    });
    const left = safeText("Apprendimy", unicode);
    p.drawText(left, {
      x: MARGIN_X,
      y: 22,
      size: 8,
      font: fontBold,
      color: C.accent,
    });
    const mid = safeText("Riassunto di studio", unicode);
    const midW = font.widthOfTextAtSize(mid, 8);
    p.drawText(mid, {
      x: (PAGE_W - midW) / 2,
      y: 22,
      size: 8,
      font,
      color: C.faint,
    });
    const right = `${i + 1} / ${total}`;
    const rightW = font.widthOfTextAtSize(right, 8);
    p.drawText(right, {
      x: PAGE_W - MARGIN_X - rightW,
      y: 22,
      size: 8,
      font,
      color: C.muted,
    });
  }

  const bytes = await doc.save();
  return Buffer.from(bytes);
}
