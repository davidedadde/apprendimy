import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  Header,
  HeadingLevel,
  ImageRun,
  LevelFormat,
  Packer,
  PageNumber,
  Paragraph,
  ShadingType,
  TextRun,
  convertInchesToTwip,
} from "docx";
import type { MdBlock } from "@/lib/export/summary-images";
import { stripMdInline } from "@/lib/export/summary-images";

/** Brand colors as hex (no #) for docx. */
const C = {
  ink: "171C14",
  body: "384233",
  muted: "6B7462",
  faint: "9AA390",
  accent: "8CB838",
  accentDark: "6A9420",
  rule: "D9E0CF",
  band: "F3F6ED",
};

const FONT = "Calibri";

function imageType(mime: string): "jpg" | "png" | "gif" | "bmp" {
  if (mime.includes("png")) return "png";
  if (mime.includes("gif")) return "gif";
  if (mime.includes("bmp")) return "bmp";
  return "jpg";
}

function readImageSize(bytes: Uint8Array): { w: number; h: number } | null {
  // PNG
  if (
    bytes.length > 24 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    const w =
      (bytes[16] << 24) | (bytes[17] << 16) | (bytes[18] << 8) | bytes[19];
    const h =
      (bytes[20] << 24) | (bytes[21] << 16) | (bytes[22] << 8) | bytes[23];
    if (w > 0 && h > 0) return { w, h };
  }
  // JPEG SOF
  if (bytes.length > 4 && bytes[0] === 0xff && bytes[1] === 0xd8) {
    let i = 2;
    while (i < bytes.length - 8) {
      if (bytes[i] !== 0xff) {
        i++;
        continue;
      }
      const marker = bytes[i + 1];
      if (marker === 0xc0 || marker === 0xc2) {
        const h = (bytes[i + 5] << 8) | bytes[i + 6];
        const w = (bytes[i + 7] << 8) | bytes[i + 8];
        if (w > 0 && h > 0) return { w, h };
        break;
      }
      const len = (bytes[i + 2] << 8) | bytes[i + 3];
      i += 2 + len;
    }
  }
  return null;
}

function fitImage(
  bytes: Uint8Array,
  maxW = 520,
  maxH = 300
): { width: number; height: number } {
  const size = readImageSize(bytes) || { w: 16, h: 9 };
  const scale = Math.min(maxW / size.w, maxH / size.h, 1);
  return {
    width: Math.round(size.w * scale),
    height: Math.round(size.h * scale),
  };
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

function brandRun(
  text: string,
  opts: {
    bold?: boolean;
    italics?: boolean;
    size?: number;
    color?: string;
    characterSpacing?: number;
  } = {}
) {
  return new TextRun({
    text,
    font: FONT,
    bold: opts.bold,
    italics: opts.italics,
    size: opts.size,
    color: opts.color,
    characterSpacing: opts.characterSpacing,
  });
}

export async function buildDocx(opts: {
  title: string;
  author?: string | null;
  blocks: MdBlock[];
}): Promise<Buffer> {
  const children: Paragraph[] = [
    new Paragraph({
      spacing: { after: 60 },
      children: [
        brandRun("APPRENDIMY", {
          bold: true,
          size: 18,
          color: C.accentDark,
          characterSpacing: 80,
        }),
        brandRun("    Riassunto di studio", {
          size: 18,
          color: C.muted,
        }),
      ],
    }),
    new Paragraph({
      spacing: { after: 80 },
      border: {
        bottom: {
          style: BorderStyle.SINGLE,
          size: 18,
          color: C.accent,
          space: 6,
        },
      },
      children: [],
    }),
    new Paragraph({
      heading: HeadingLevel.TITLE,
      spacing: { before: 160, after: 120 },
      children: [
        brandRun(opts.title, {
          bold: true,
          size: 40,
          color: C.ink,
        }),
      ],
    }),
  ];

  const meta = [
    opts.author ? stripMdInline(opts.author) : null,
    formatExportDate(),
  ]
    .filter(Boolean)
    .join("  ·  ");

  if (meta) {
    children.push(
      new Paragraph({
        spacing: { after: 400 },
        children: [
          brandRun(meta, {
            size: 20,
            color: C.muted,
            italics: true,
          }),
        ],
      })
    );
  } else {
    children.push(
      new Paragraph({
        spacing: { after: 320 },
        children: [],
      })
    );
  }

  for (const b of opts.blocks) {
    if (b.type === "h2") {
      children.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_1,
          spacing: { before: 420, after: 160 },
          shading: { type: ShadingType.CLEAR, fill: C.band },
          border: {
            left: {
              style: BorderStyle.SINGLE,
              size: 24,
              color: C.accent,
              space: 10,
            },
          },
          children: [
            brandRun(stripMdInline(b.text), {
              bold: true,
              size: 28,
              color: C.ink,
            }),
          ],
        })
      );
    } else if (b.type === "h3") {
      children.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_2,
          spacing: { before: 300, after: 100 },
          children: [
            brandRun(stripMdInline(b.text), {
              bold: true,
              size: 24,
              color: C.ink,
            }),
          ],
        })
      );
    } else if (b.type === "p") {
      children.push(
        new Paragraph({
          spacing: { after: 180, line: 276 },
          children: [
            brandRun(stripMdInline(b.text), {
              size: 22,
              color: C.body,
            }),
          ],
        })
      );
    } else if (b.type === "ul") {
      for (const item of b.items) {
        children.push(
          new Paragraph({
            spacing: { after: 100, line: 276 },
            indent: { left: convertInchesToTwip(0.2) },
            numbering: { reference: "apprendimy-bullets", level: 0 },
            children: [
              brandRun(stripMdInline(item), {
                size: 22,
                color: C.body,
              }),
            ],
          })
        );
      }
      children.push(
        new Paragraph({
          spacing: { after: 80 },
          children: [],
        })
      );
    } else if (b.type === "image") {
      try {
        const dim = fitImage(b.bytes);
        children.push(
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 240, after: 80 },
            border: {
              top: {
                style: BorderStyle.SINGLE,
                size: 4,
                color: C.rule,
                space: 10,
              },
              bottom: {
                style: BorderStyle.SINGLE,
                size: 4,
                color: C.rule,
                space: 6,
              },
              left: {
                style: BorderStyle.SINGLE,
                size: 4,
                color: C.rule,
                space: 10,
              },
              right: {
                style: BorderStyle.SINGLE,
                size: 4,
                color: C.rule,
                space: 10,
              },
            },
            children: [
              new ImageRun({
                data: b.bytes,
                type: imageType(b.mimeType),
                transformation: dim,
                altText: {
                  title: b.caption,
                  description: b.caption,
                  name: b.caption,
                },
              }),
            ],
          })
        );
        children.push(
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 40 },
            children: [
              brandRun(b.caption, {
                italics: true,
                size: 18,
                color: C.muted,
              }),
            ],
          })
        );
        if (b.credit) {
          children.push(
            new Paragraph({
              alignment: AlignmentType.CENTER,
              spacing: { after: 280 },
              children: [
                brandRun(b.credit, {
                  size: 14,
                  color: C.faint,
                }),
              ],
            })
          );
        } else {
          children.push(
            new Paragraph({
              spacing: { after: 200 },
              children: [],
            })
          );
        }
      } catch {
        /* skip broken image */
      }
    }
  }

  const header = new Header({
    children: [
      new Paragraph({
        border: {
          bottom: {
            style: BorderStyle.SINGLE,
            size: 12,
            color: C.accent,
            space: 8,
          },
        },
        spacing: { after: 80 },
        children: [
          brandRun("APPRENDIMY", {
            bold: true,
            size: 16,
            color: C.accentDark,
            characterSpacing: 60,
          }),
          brandRun(`  ·  ${opts.title.slice(0, 60)}${opts.title.length > 60 ? "…" : ""}`, {
            size: 16,
            color: C.faint,
          }),
        ],
      }),
    ],
  });

  const footer = new Footer({
    children: [
      new Paragraph({
        border: {
          top: {
            style: BorderStyle.SINGLE,
            size: 6,
            color: C.rule,
            space: 10,
          },
        },
        alignment: AlignmentType.CENTER,
        children: [
          brandRun("Apprendimy  ·  Riassunto di studio  ·  ", {
            size: 16,
            color: C.faint,
          }),
          brandRun("Pag. ", {
            size: 16,
            color: C.muted,
          }),
          new TextRun({
            children: [PageNumber.CURRENT],
            font: FONT,
            size: 16,
            color: C.muted,
          }),
          brandRun(" / ", {
            size: 16,
            color: C.faint,
          }),
          new TextRun({
            children: [PageNumber.TOTAL_PAGES],
            font: FONT,
            size: 16,
            color: C.muted,
          }),
        ],
      }),
    ],
  });

  const doc = new Document({
    creator: "Apprendimy",
    title: opts.title,
    description: "Riassunto di studio esportato da Apprendimy",
    styles: {
      default: {
        document: {
          run: { font: FONT, size: 22, color: C.body },
          paragraph: { spacing: { line: 276, after: 120 } },
        },
      },
    },
    numbering: {
      config: [
        {
          reference: "apprendimy-bullets",
          levels: [
            {
              level: 0,
              format: LevelFormat.BULLET,
              text: "●",
              alignment: AlignmentType.LEFT,
              style: {
                paragraph: {
                  indent: {
                    left: convertInchesToTwip(0.35),
                    hanging: convertInchesToTwip(0.18),
                  },
                },
                run: { color: C.accent, font: FONT, size: 18 },
              },
            },
          ],
        },
      ],
    },
    sections: [
      {
        properties: {
          page: {
            margin: {
              top: convertInchesToTwip(1.05),
              bottom: convertInchesToTwip(0.95),
              left: convertInchesToTwip(0.95),
              right: convertInchesToTwip(0.95),
            },
          },
        },
        headers: { default: header },
        footers: { default: footer },
        children,
      },
    ],
  });

  return Buffer.from(await Packer.toBuffer(doc));
}
