import { generateWithFallback } from "@/lib/ai/prompts";
import { safeFetch } from "@/lib/net/safe-fetch";

export type PlannedImage = {
  afterHeading: string;
  query: string;
  caption: string;
  why: string;
};

export type ResolvedImage = PlannedImage & {
  url: string;
  bytes: Uint8Array;
  mimeType: string;
  credit: string;
};

/** Parse markdown into ordered blocks for exporters. */
export type MdBlock =
  | { type: "h2" | "h3"; text: string }
  | { type: "p"; text: string }
  | { type: "ul"; items: string[] }
  | { type: "image"; caption: string; url: string; bytes: Uint8Array; mimeType: string; credit: string };

export function parseMarkdownBlocks(md: string): MdBlock[] {
  const lines = md.replace(/\r\n/g, "\n").split("\n");
  const blocks: MdBlock[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      i++;
      continue;
    }
    if (line.startsWith("## ")) {
      blocks.push({ type: "h2", text: line.slice(3).trim() });
      i++;
      continue;
    }
    if (line.startsWith("### ")) {
      blocks.push({ type: "h3", text: line.slice(4).trim() });
      i++;
      continue;
    }
    if (/^#\s+/.test(line)) {
      blocks.push({ type: "h2", text: line.replace(/^#+\s+/, "").trim() });
      i++;
      continue;
    }
    if (/^[-*•]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*•]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^[-*•]\s+/, "").trim());
        i++;
      }
      blocks.push({ type: "ul", items });
      continue;
    }
    const para: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !lines[i].startsWith("#") &&
      !/^[-*•]\s+/.test(lines[i])
    ) {
      para.push(lines[i].trim());
      i++;
    }
    if (para.length) {
      blocks.push({ type: "p", text: para.join(" ") });
    }
  }
  return blocks;
}

export function stripMdInline(text: string) {
  return text
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/\*(.+?)\*/g, "$1")
    .replace(/`(.+?)`/g, "$1")
    .replace(/\[(.+?)\]\(.+?\)/g, "$1")
    .trim();
}

/**
 * Ask the model for 0–3 images only where a visual is indispensable.
 * Decorative / filler images are explicitly forbidden.
 * On AI failure (quota / high demand), returns [] so export still works.
 */
export async function planEssentialImages(
  userId: string,
  title: string,
  summaryMd: string
): Promise<PlannedImage[]> {
  try {
    const { text } = await generateWithFallback(userId, {
      system: `Sei un art director didattico molto selettivo. Decidi SE e DOVE mettere immagini in un riassunto di studio.

Regola d'oro: ZERO immagini di default. Aggiungi un'immagine SOLO se senza di essa lo studente non capirebbe un concetto spaziale, anatomico, di interfaccia, di processo, di mappa, di schema o di oggetto fisico.

MAI immagini per:
- sezioni "Da ricordare" / checklist / elenchi
- definizioni astratte, motivazionali, metafore
- semplice testo esplicativo già chiaro
- decorazione, stock generico, filler

Massimo 2 immagini (raramente 3). Preferisci 0 o 1.
query in inglese, concreto e cercabile (es. "neuron synapse diagram labeled", non "learning").
afterHeading = intestazione markdown esatta (## o ###) DOPO cui inserire l'immagine.
caption in italiano, una riga.
Rispondi SOLO JSON: {"images":[{"afterHeading":"## Titolo","query":"...","caption":"...","why":"..."}]}`,
      prompt: `Titolo lezione: ${title}\n\nRiassunto:\n${summaryMd.slice(0, 9000)}`,
    });

    const cleaned = text
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/i, "")
      .trim();
    const parsed = JSON.parse(cleaned) as { images?: PlannedImage[] };
    const images = Array.isArray(parsed.images) ? parsed.images : [];
    return images
      .filter(
        (img) =>
          img &&
          typeof img.afterHeading === "string" &&
          typeof img.query === "string" &&
          img.query.trim().length > 2
      )
      .slice(0, 3)
      .map((img) => ({
        afterHeading: img.afterHeading.trim(),
        query: img.query.trim(),
        caption: (img.caption || "").trim() || img.query,
        why: (img.why || "").trim(),
      }));
  } catch (e) {
    console.warn(
      "[export] image planning skipped:",
      e instanceof Error ? e.message.slice(0, 160) : e
    );
    return [];
  }
}

async function searchOpenverse(query: string): Promise<{
  url: string;
  credit: string;
} | null> {
  const endpoint = new URL("https://api.openverse.org/v1/images/");
  endpoint.searchParams.set("q", query);
  endpoint.searchParams.set("page_size", "5");
  endpoint.searchParams.set("license", "commercial");
  endpoint.searchParams.set("category", "photograph,illustration,digitized_artwork");

  const res = await fetch(endpoint.toString(), {
    headers: {
      Accept: "application/json",
      "User-Agent": "Apprendimy/1.0 (study export)",
    },
  });
  if (!res.ok) return null;
  const data = (await res.json()) as {
    results?: {
      url?: string;
      thumbnail?: string;
      title?: string;
      creator?: string | null;
      license?: string;
    }[];
  };
  const hit = data.results?.find((r) => r.url || r.thumbnail);
  if (!hit) return null;
  const url = hit.url || hit.thumbnail!;
  const credit = [hit.creator, hit.license, hit.title]
    .filter(Boolean)
    .join(" · ")
    .slice(0, 120);
  return { url, credit: credit || "Openverse" };
}

async function downloadImage(
  url: string
): Promise<{ bytes: Uint8Array; mimeType: string } | null> {
  try {
    const res = await safeFetch(url, { headers: { Accept: "image/*" } });
    if (!res.ok) return null;
    const mimeType = (res.headers.get("content-type") || "image/jpeg")
      .split(";")[0]
      .trim();
    if (!mimeType.startsWith("image/")) return null;
    const buf = new Uint8Array(await res.arrayBuffer());
    if (buf.byteLength < 800 || buf.byteLength > 8_000_000) return null;
    return { bytes: buf, mimeType };
  } catch {
    return null;
  }
}

export async function resolveEssentialImages(
  planned: PlannedImage[]
): Promise<ResolvedImage[]> {
  const out: ResolvedImage[] = [];
  for (const plan of planned) {
    const found = await searchOpenverse(plan.query);
    if (!found) continue;
    const file = await downloadImage(found.url);
    if (!file) continue;
    out.push({
      ...plan,
      url: found.url,
      bytes: file.bytes,
      mimeType: file.mimeType,
      credit: found.credit,
    });
  }
  return out;
}

/** Interleave resolved images after matching headings. */
export function weaveImages(
  blocks: MdBlock[],
  images: ResolvedImage[]
): MdBlock[] {
  if (!images.length) return blocks;
  const used = new Set<number>();
  const result: MdBlock[] = [];

  for (const block of blocks) {
    result.push(block);
    if (block.type !== "h2" && block.type !== "h3") continue;
    const headingLine =
      block.type === "h2" ? `## ${block.text}` : `### ${block.text}`;
    const idx = images.findIndex((img, i) => {
      if (used.has(i)) return false;
      const target = img.afterHeading.replace(/^#+\s*/, "").trim().toLowerCase();
      const here = block.text.trim().toLowerCase();
      return (
        img.afterHeading.trim().toLowerCase() === headingLine.toLowerCase() ||
        target === here ||
        here.includes(target) ||
        target.includes(here)
      );
    });
    if (idx >= 0) {
      used.add(idx);
      const img = images[idx];
      result.push({
        type: "image",
        caption: img.caption,
        url: img.url,
        bytes: img.bytes,
        mimeType: img.mimeType,
        credit: img.credit,
      });
    }
  }
  return result;
}
