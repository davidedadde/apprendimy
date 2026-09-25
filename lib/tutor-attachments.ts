export const TUTOR_ATTACH_MAX_BYTES = 10 * 1024 * 1024; // 10 MB
export const TUTOR_ATTACH_MAX_CHARS = 60_000;
export const TUTOR_ATTACH_MAX_PER_MESSAGE = 5;

const TEXT_MIME = new Set([
  "text/plain",
  "text/markdown",
  "text/csv",
  "text/x-markdown",
  "application/json",
  "application/csv",
]);

const PDF_MIME = new Set(["application/pdf"]);

const IMAGE_MIME = new Set([
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
  "image/gif",
]);

export function isAllowedTutorAttachment(mime: string, fileName: string) {
  const lower = fileName.toLowerCase();
  if (PDF_MIME.has(mime) || lower.endsWith(".pdf")) return true;
  if (TEXT_MIME.has(mime)) return true;
  if (/\.(txt|md|markdown|csv|json|tex)$/i.test(lower)) return true;
  if (IMAGE_MIME.has(mime) || /\.(png|jpe?g|webp|gif)$/i.test(lower)) return true;
  return false;
}

export async function extractTutorAttachmentText(opts: {
  buffer: Buffer;
  mimeType: string;
  fileName: string;
}): Promise<{ text: string; kind: "pdf" | "text" | "image" | "empty" }> {
  const mime = opts.mimeType || "application/octet-stream";
  const name = opts.fileName || "file";

  if (PDF_MIME.has(mime) || name.toLowerCase().endsWith(".pdf")) {
    try {
      const { extractText } = await import("unpdf");
      const { text } = await extractText(new Uint8Array(opts.buffer), {
        mergePages: true,
      });
      const joined = Array.isArray(text) ? text.join("\n\n") : String(text || "");
      const cleaned = joined.replace(/\u0000/g, "").trim();
      if (!cleaned) {
        return {
          text: `[PDF “${name}” senza testo estraibile — potrebbe essere scansionato/immagini. Chiedi all'utente di descrivere il problema.]`,
          kind: "empty",
        };
      }
      return {
        text: cleaned.slice(0, TUTOR_ATTACH_MAX_CHARS),
        kind: "pdf",
      };
    } catch (e) {
      const msg = e instanceof Error ? e.message : "errore lettura PDF";
      return {
        text: `[Impossibile leggere il PDF “${name}”: ${msg}]`,
        kind: "empty",
      };
    }
  }

  if (
    TEXT_MIME.has(mime) ||
    /\.(txt|md|markdown|csv|json|tex)$/i.test(name)
  ) {
    const cleaned = opts.buffer
      .toString("utf8")
      .replace(/\u0000/g, "")
      .trim();
    return {
      text: cleaned.slice(0, TUTOR_ATTACH_MAX_CHARS) || `[File testo vuoto: ${name}]`,
      kind: "text",
    };
  }

  if (IMAGE_MIME.has(mime) || /\.(png|jpe?g|webp|gif)$/i.test(name)) {
    return {
      text: `[Immagine allegata: “${name}”. Non ho OCR automatico: chiedi all'utente di descrivere formule/figure se servono, oppure trascrivi ciò che dice.]`,
      kind: "image",
    };
  }

  return {
    text: `[Allegato non supportato: ${name}]`,
    kind: "empty",
  };
}

export function formatAttachmentsForPrompt(
  files: { fileName: string; mimeType: string; textContent: string }[]
) {
  if (!files.length) return "";
  const blocks = files.map((f, i) => {
    return `--- ALLEGATO ${i + 1}: ${f.fileName} (${f.mimeType}) ---\n${f.textContent}\n--- FINE ALLEGATO ${i + 1} ---`;
  });
  return `\n\nMATERIALE CARICATO DALL'UTENTE (usalo per rispondere; per matematica risolvi i problemi presenti):\n${blocks.join("\n\n")}`;
}
