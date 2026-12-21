import { createDecipheriv, createHash } from "node:crypto";
import { createKeyring, maskSecret, type Keyring } from "@apprendimy/byok";

export { maskSecret as maskKey };

function secrets() {
  const current =
    process.env.APP_ENCRYPTION_KEY || process.env.AUTH_SECRET || "";
  if (current.length < 16) {
    throw new Error(
      "Imposta APP_ENCRYPTION_KEY (o AUTH_SECRET) con almeno 16 caratteri"
    );
  }
  const previous = process.env.APP_ENCRYPTION_KEY_PREVIOUS || "";
  return { current, previous: previous ? [previous] : [] };
}

function keyring(): Keyring {
  const { current, previous } = secrets();
  return createKeyring({ secret: current, previousSecrets: previous });
}

/** Values stored before @apprendimy/byok: `iv:tag:data`, SHA-256 key. */
const isLegacy = (payload: string) => payload.includes(":");

function decryptLegacy(payload: string): string {
  const [iv, tag, data] = payload
    .split(":")
    .map((part) => Buffer.from(part, "base64"));
  if (!iv || !tag || !data) throw new Error("Invalid encrypted payload");
  const { current, previous } = secrets();
  let lastError: unknown;
  for (const secret of [current, ...previous]) {
    try {
      const key = createHash("sha256").update(secret).digest();
      const decipher = createDecipheriv("aes-256-gcm", key, iv, {
        authTagLength: 16,
      });
      decipher.setAuthTag(tag);
      return Buffer.concat([decipher.update(data), decipher.final()]).toString(
        "utf8"
      );
    } catch (e) {
      lastError = e;
    }
  }
  throw lastError;
}

/** `context` ties the value to its owner, e.g. `user:<id>:openai`. */
export function encryptSecret(plain: string, context: string): string {
  return keyring().encrypt(plain, context);
}

export function decryptSecret(payload: string, context: string): string {
  return isLegacy(payload)
    ? decryptLegacy(payload)
    : keyring().decrypt(payload, context);
}

/**
 * True when a rotation is in progress (APP_ENCRYPTION_KEY_PREVIOUS is set) and
 * the value still has to be re-encrypted.
 */
export function needsRotation(payload: string): boolean {
  if (!secrets().previous.length) return false;
  return isLegacy(payload) || keyring().needsRotation(payload);
}

/** Soft check: can we encrypt without throwing? */
export function encryptionReady(): boolean {
  try {
    keyring();
    return true;
  } catch {
    return false;
  }
}
