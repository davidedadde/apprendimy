/** Browser helper: upload a File to the user's private S3/R2. */

const PROXY_MAX_VIDEO = 100 * 1024 * 1024;

async function uploadViaProxy(
  file: File,
  kind: "video" | "cover" | "file" | "image",
  onProgress?: (pct: number) => void
): Promise<{ key: string; publicUrl: string }> {
  const form = new FormData();
  form.append("kind", kind);
  form.append("file", file, file.name);

  const data = await new Promise<{ key: string; publicUrl: string }>(
    (resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open("POST", "/api/storage/upload");
      xhr.upload.onprogress = (e) => {
        if (!e.lengthComputable || !onProgress) return;
        onProgress(Math.round((e.loaded / e.total) * 100));
      };
      xhr.onload = () => {
        let body: { error?: string; key?: string; publicUrl?: string } = {};
        try {
          body = JSON.parse(xhr.responseText || "{}");
        } catch {
          /* ignore */
        }
        if (xhr.status >= 200 && xhr.status < 300 && body.key && body.publicUrl) {
          resolve({ key: body.key, publicUrl: body.publicUrl });
        } else {
          reject(new Error(body.error || `Upload fallito (HTTP ${xhr.status})`));
        }
      };
      xhr.onerror = () => reject(new Error("Upload fallito: rete"));
      xhr.send(form);
    }
  );

  return data;
}

async function uploadViaPresign(
  file: File,
  kind: "video" | "cover" | "file" | "image",
  onProgress?: (pct: number) => void
): Promise<{ key: string; publicUrl: string }> {
  const presignRes = await fetch("/api/storage/presign", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      kind,
      fileName: file.name,
      contentType: file.type || "application/octet-stream",
      contentLength: file.size,
    }),
  });
  const presign = await presignRes.json();
  if (!presignRes.ok) {
    throw new Error(presign.error || "Impossibile preparare l’upload");
  }

  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", presign.uploadUrl);
    xhr.setRequestHeader(
      "Content-Type",
      file.type || "application/octet-stream"
    );
    xhr.upload.onprogress = (e) => {
      if (!e.lengthComputable || !onProgress) return;
      onProgress(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) resolve();
      else reject(new Error(`Upload fallito (HTTP ${xhr.status})`));
    };
    xhr.onerror = () =>
      reject(
        new Error(
          "Upload diretto al bucket bloccato (CORS). In Impostazioni → Spazio dati ricollega lo storage, oppure usa un file più piccolo."
        )
      );
    xhr.send(file);
  });

  return { key: presign.key as string, publicUrl: presign.publicUrl as string };
}

/**
 * Covers/images/files go through the Next.js proxy (no R2 CORS needed).
 * Large videos use a presigned PUT to the bucket (requires bucket CORS).
 */
export async function uploadToUserStorage(
  file: File,
  kind: "video" | "cover" | "file" | "image",
  onProgress?: (pct: number) => void
): Promise<{ key: string; publicUrl: string }> {
  const preferProxy = kind !== "video" || file.size <= PROXY_MAX_VIDEO;

  if (preferProxy) {
    return uploadViaProxy(file, kind, onProgress);
  }

  try {
    return await uploadViaPresign(file, kind, onProgress);
  } catch (err) {
    if (file.size <= PROXY_MAX_VIDEO) {
      return uploadViaProxy(file, kind, onProgress);
    }
    throw err;
  }
}
