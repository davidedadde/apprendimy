import { createHash, createCipheriv, createDecipheriv, randomBytes } from "crypto";

function getKey() {
  const secret =
    process.env.APP_ENCRYPTION_KEY ||
    process.env.AUTH_SECRET ||
    "";
  if (!secret || secret.length < 16) {
    throw new Error(
      "Imposta APP_ENCRYPTION_KEY (o AUTH_SECRET) con almeno 16 caratteri"
    );
  }
  return createHash("sha256").update(secret).digest();
}

export function encryptSecret(plain: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", getKey(), iv);
  const enc = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("base64")}:${tag.toString("base64")}:${enc.toString("base64")}`;
}

export function decryptSecret(payload: string): string {
  const [ivB64, tagB64, dataB64] = payload.split(":");
  if (!ivB64 || !tagB64 || !dataB64) throw new Error("Invalid encrypted payload");
  const decipher = createDecipheriv(
    "aes-256-gcm",
    getKey(),
    Buffer.from(ivB64, "base64")
  );
  decipher.setAuthTag(Buffer.from(tagB64, "base64"));
  return Buffer.concat([
    decipher.update(Buffer.from(dataB64, "base64")),
    decipher.final(),
  ]).toString("utf8");
}

export function maskKey(key: string) {
  if (key.length < 8) return "••••";
  return `${key.slice(0, 3)}••••${key.slice(-4)}`;
}

/** Soft check: can we encrypt without throwing? */
export function encryptionReady(): boolean {
  try {
    getKey();
    return true;
  } catch {
    return false;
  }
}
