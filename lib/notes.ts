/** Strip HTML to a short plain-text preview for notes lists. */
export function htmlToPreview(html: string, max = 180): string {
  const text = html
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<\/(p|div|h[1-6]|li|tr)>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/\s+/g, " ")
    .trim();
  if (text.length <= max) return text;
  return `${text.slice(0, max - 1).trim()}…`;
}

export function htmlToPlain(html: string): string {
  return htmlToPreview(html, 100_000);
}

function decodeEntities(s: string) {
  return s
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/g, "'");
}

function stripTags(s: string) {
  return decodeEntities(s.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim());
}

/** Rough HTML → markdown blocks for PDF / Word exporters. */
export function htmlToExportBlocks(
  html: string
): Array<
  | { type: "h2" | "h3"; text: string }
  | { type: "p"; text: string }
  | { type: "ul"; items: string[] }
> {
  const blocks: Array<
    | { type: "h2" | "h3"; text: string }
    | { type: "p"; text: string }
    | { type: "ul"; items: string[] }
  > = [];

  const cleaned = html
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, "")
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/\r\n/g, "\n");

  const chunkRe =
    /<(h[23]|p|li|pre|blockquote)(?:\s[^>]*)?>([\s\S]*?)<\/\1>|<(?:br|hr)\s*\/?>/gi;
  let match: RegExpExecArray | null;
  let listBuf: string[] = [];

  const flushList = () => {
    if (listBuf.length) {
      blocks.push({ type: "ul", items: listBuf });
      listBuf = [];
    }
  };

  while ((match = chunkRe.exec(cleaned))) {
    const tag = (match[1] || "").toLowerCase();
    const inner = match[2] || "";
    if (!tag) {
      flushList();
      continue;
    }
    if (tag === "li") {
      const text = stripTags(inner);
      if (text) listBuf.push(text);
      continue;
    }
    flushList();
    const text = stripTags(inner.replace(/<br\s*\/?>/gi, "\n"));
    if (!text) continue;
    if (tag === "h2") blocks.push({ type: "h2", text });
    else if (tag === "h3") blocks.push({ type: "h3", text });
    else blocks.push({ type: "p", text });
  }
  flushList();

  if (!blocks.length) {
    const plain = htmlToPlain(html);
    if (plain) blocks.push({ type: "p", text: plain });
  }
  return blocks;
}

export function noteDownloadHtml(title: string, html: string) {
  return `<!DOCTYPE html>
<html lang="it">
<head>
<meta charset="utf-8"/>
<title>${escapeAttr(title)}</title>
<style>
  body{font-family:ui-sans-serif,system-ui,sans-serif;max-width:720px;margin:40px auto;padding:0 20px;line-height:1.7;color:#111}
  h2{font-size:1.6rem;letter-spacing:-.03em} h3{font-size:1.2rem}
  pre{background:#f4f4f0;padding:14px;border-radius:10px;overflow:auto;font-size:13px}
  .study-note-ts{font-family:ui-monospace,monospace;font-size:12px;background:#eef6d8;padding:2px 8px;border-radius:999px}
  blockquote{border-left:3px solid #c8f06a;margin:12px 0;padding-left:14px;color:#444}
</style>
</head>
<body>
${html}
</body>
</html>`;
}

function escapeAttr(s: string) {
  return s
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;");
}

export function triggerBrowserDownload(
  filename: string,
  content: string | Blob,
  mime?: string
) {
  const blob =
    content instanceof Blob
      ? content
      : new Blob([content], { type: mime || "application/octet-stream" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
