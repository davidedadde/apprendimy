import PptxGenJS from "pptxgenjs";
import type { MdBlock } from "@/lib/export/summary-images";
import { stripMdInline } from "@/lib/export/summary-images";

type SlideChunk = {
  title: string;
  body: string[];
  image?: { bytes: Uint8Array; mimeType: string; caption: string };
};

function chunkBlocks(title: string, blocks: MdBlock[]): SlideChunk[] {
  const slides: SlideChunk[] = [];
  let current: SlideChunk = { title, body: [] };

  const push = () => {
    if (current.body.length || current.image || slides.length === 0) {
      slides.push(current);
    }
  };

  for (const b of blocks) {
    if (b.type === "h2" || b.type === "h3") {
      push();
      current = { title: stripMdInline(b.text), body: [] };
    } else if (b.type === "p") {
      current.body.push(stripMdInline(b.text));
    } else if (b.type === "ul") {
      for (const item of b.items) {
        current.body.push(`• ${stripMdInline(item)}`);
      }
    } else if (b.type === "image") {
      // Image gets its own focused slide after the section text
      if (current.body.length) {
        push();
        current = {
          title: current.title,
          body: [],
          image: {
            bytes: b.bytes,
            mimeType: b.mimeType,
            caption: b.caption,
          },
        };
      } else {
        current.image = {
          bytes: b.bytes,
          mimeType: b.mimeType,
          caption: b.caption,
        };
      }
      push();
      current = { title: current.title, body: [] };
    }
  }
  push();
  return slides.filter((s) => s.body.length || s.image || s.title);
}

function dataUrl(bytes: Uint8Array, mime: string) {
  const b64 = Buffer.from(bytes).toString("base64");
  return `data:${mime};base64,${b64}`;
}

export async function buildPptx(opts: {
  title: string;
  author?: string | null;
  blocks: MdBlock[];
}): Promise<Buffer> {
  const pptx = new PptxGenJS();
  pptx.author = "Apprendimy";
  pptx.title = opts.title;
  pptx.layout = "LAYOUT_WIDE";

  // Title slide
  {
    const s = pptx.addSlide();
    s.addShape(pptx.ShapeType.rect, {
      x: 0,
      y: 0,
      w: "100%",
      h: "100%",
      fill: { color: "0A0A0A" },
    });
    s.addText("APPRENDIMY", {
      x: 0.8,
      y: 1.4,
      w: 11,
      h: 0.35,
      fontSize: 12,
      color: "C8F06A",
      fontFace: "Arial",
      bold: true,
      charSpacing: 4,
    });
    s.addText(opts.title, {
      x: 0.8,
      y: 2.0,
      w: 11,
      h: 1.4,
      fontSize: 32,
      color: "FFFFFF",
      fontFace: "Arial",
      bold: true,
    });
    if (opts.author) {
      s.addText(opts.author, {
        x: 0.8,
        y: 3.5,
        w: 11,
        h: 0.4,
        fontSize: 14,
        color: "A1A1AA",
        fontFace: "Arial",
      });
    }
  }

  const slides = chunkBlocks(opts.title, opts.blocks);
  for (const chunk of slides) {
    const s = pptx.addSlide();
    s.addShape(pptx.ShapeType.rect, {
      x: 0,
      y: 0,
      w: "100%",
      h: "100%",
      fill: { color: "0A0A0A" },
    });
    s.addText(chunk.title, {
      x: 0.7,
      y: 0.45,
      w: chunk.image ? 6.2 : 11.5,
      h: 0.7,
      fontSize: 22,
      color: "FFFFFF",
      fontFace: "Arial",
      bold: true,
    });

    if (chunk.body.length) {
      s.addText(chunk.body.join("\n\n"), {
        x: 0.7,
        y: 1.3,
        w: chunk.image ? 6.2 : 11.5,
        h: 5.2,
        fontSize: 15,
        color: "D4D4D8",
        fontFace: "Arial",
        valign: "top",
      });
    }

    if (chunk.image) {
      try {
        s.addImage({
          data: dataUrl(chunk.image.bytes, chunk.image.mimeType),
          x: 7.2,
          y: 1.2,
          w: 5.2,
          h: 3.6,
        });
        s.addText(chunk.image.caption, {
          x: 7.2,
          y: 4.95,
          w: 5.2,
          h: 0.5,
          fontSize: 11,
          color: "A1A1AA",
          fontFace: "Arial",
          italic: true,
        });
      } catch {
        /* skip */
      }
    }
  }

  const out = (await pptx.write({ outputType: "nodebuffer" })) as Buffer;
  return Buffer.from(out);
}
