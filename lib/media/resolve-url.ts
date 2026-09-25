/**
 * Turn share / viewer URLs into something a server can download as bytes.
 * Direct .mp4/.mp3 links are returned unchanged.
 */
export function resolveMediaDownloadUrl(raw: string): string {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return raw.trim();
  }

  const host = url.hostname.replace(/^www\./, "").toLowerCase();

  // Google Drive: /file/d/ID/… or open?id=ID
  if (host === "drive.google.com" || host === "docs.google.com") {
    const fromPath = url.pathname.match(/\/file\/d\/([^/]+)/);
    const id = fromPath?.[1] || url.searchParams.get("id");
    if (id) {
      return `https://drive.google.com/uc?export=download&id=${encodeURIComponent(id)}`;
    }
  }

  // Dropbox share links → direct download
  if (host === "dropbox.com" || host.endsWith(".dropbox.com")) {
    url.searchParams.set("dl", "1");
    if (host === "dropbox.com") {
      url.hostname = "dl.dropboxusercontent.com";
    }
    return url.toString();
  }

  // OneDrive / SharePoint short links often need download=1
  if (
    host.endsWith("onedrive.live.com") ||
    host.endsWith("sharepoint.com") ||
    host === "1drv.ms"
  ) {
    url.searchParams.set("download", "1");
    return url.toString();
  }

  return url.toString();
}

/** True if the URL path looks like a direct media file. */
export function isLikelyDirectMediaUrl(raw: string): boolean {
  try {
    const path = new URL(raw).pathname.toLowerCase();
    return /\.(mp4|webm|ogg|mp3|m4a|wav|aac|mov|flac|mpeg|mpga)(\?|$)/i.test(
      path
    );
  } catch {
    return false;
  }
}
