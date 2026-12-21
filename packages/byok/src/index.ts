import {
  createCipheriv,
  createDecipheriv,
  hkdfSync,
  randomBytes,
} from "node:crypto";

const VERSION = "byok1";
const MIN_SECRET_LENGTH = 16;
const IV_BYTES = 12;
const TAG_BYTES = 16;

export type ByokErrorCode =
  /** A configured secret is missing or too short. */
  | "INVALID_SECRET"
  /** The payload was not produced by this library, or is truncated. */
  | "INVALID_PAYLOAD"
  /** The payload was encrypted with a secret that is not in the keyring. */
  | "UNKNOWN_KEY"
  /** Wrong context, or the payload was modified. */
  | "DECRYPTION_FAILED";

export class ByokError extends Error {
  readonly code: ByokErrorCode;

  constructor(code: ByokErrorCode, message: string) {
    super(message);
    this.name = "ByokError";
    this.code = code;
  }
}

export type KeyringOptions = {
  /** Encrypts new values. Use at least 32 random bytes. */
  secret: string;
  /** Older secrets, still accepted when decrypting. */
  previousSecrets?: readonly string[];
};

export type Keyring = {
  /**
   * Encrypts a value. `context` ties the result to its owner, for example
   * `user:42:openai`: decrypting it with any other context fails.
   */
  encrypt(plaintext: string, context: string): string;
  /** Decrypts a value. Throws `ByokError` when that is not possible. */
  decrypt(payload: string, context: string): string;
  /** True when the payload was not encrypted with the current secret. */
  needsRotation(payload: string): boolean;
  /** Re-encrypts a value with the current secret. */
  rotate(payload: string, context: string): string;
};

type DerivedKey = { id: string; key: Buffer };

function derive(secret: string): DerivedKey {
  if (typeof secret !== "string" || secret.length < MIN_SECRET_LENGTH) {
    throw new ByokError(
      "INVALID_SECRET",
      `Each secret must be at least ${MIN_SECRET_LENGTH} characters long`
    );
  }
  const expand = (info: string, length: number) =>
    Buffer.from(hkdfSync("sha256", secret, "", info, length));
  return {
    id: expand("@apprendimy/byok key id", 6).toString("base64url"),
    key: expand("@apprendimy/byok encryption", 32),
  };
}

function parse(payload: string) {
  const [version, keyId, body, ...rest] = String(payload).split(".");
  const bytes = Buffer.from(body ?? "", "base64url");
  if (
    version !== VERSION ||
    !keyId ||
    rest.length ||
    bytes.length < IV_BYTES + TAG_BYTES
  ) {
    throw new ByokError("INVALID_PAYLOAD", "Not a valid encrypted payload");
  }
  return {
    keyId,
    iv: bytes.subarray(0, IV_BYTES),
    tag: bytes.subarray(IV_BYTES, IV_BYTES + TAG_BYTES),
    data: bytes.subarray(IV_BYTES + TAG_BYTES),
  };
}

/** Creates a keyring that encrypts with AES-256-GCM. Server side only. */
export function createKeyring(options: KeyringOptions): Keyring {
  const current = derive(options.secret);
  const keys = new Map<string, Buffer>();
  for (const secret of options.previousSecrets ?? []) {
    const previous = derive(secret);
    keys.set(previous.id, previous.key);
  }
  keys.set(current.id, current.key);

  // The header is authenticated too, so it cannot be swapped.
  const aad = (keyId: string, context: string) =>
    Buffer.from(`${VERSION}.${keyId}.${context}`, "utf8");

  const keyring: Keyring = {
    encrypt(plaintext, context) {
      const iv = randomBytes(IV_BYTES);
      const cipher = createCipheriv("aes-256-gcm", current.key, iv);
      cipher.setAAD(aad(current.id, context));
      const data = Buffer.concat([
        cipher.update(plaintext, "utf8"),
        cipher.final(),
      ]);
      const body = Buffer.concat([iv, cipher.getAuthTag(), data]);
      return `${VERSION}.${current.id}.${body.toString("base64url")}`;
    },

    decrypt(payload, context) {
      const { keyId, iv, tag, data } = parse(payload);
      const key = keys.get(keyId);
      if (!key) {
        throw new ByokError(
          "UNKNOWN_KEY",
          "The payload was encrypted with a secret that is not in the keyring"
        );
      }
      try {
        const decipher = createDecipheriv("aes-256-gcm", key, iv, {
          authTagLength: TAG_BYTES,
        });
        decipher.setAAD(aad(keyId, context));
        decipher.setAuthTag(tag);
        return Buffer.concat([
          decipher.update(data),
          decipher.final(),
        ]).toString("utf8");
      } catch {
        throw new ByokError(
          "DECRYPTION_FAILED",
          "Wrong context, or the payload was modified"
        );
      }
    },

    needsRotation(payload) {
      return parse(payload).keyId !== current.id;
    },

    rotate(payload, context) {
      return keyring.encrypt(keyring.decrypt(payload, context), context);
    },
  };
  return keyring;
}

/** Masks a key for display, for example `sk-••••1234`. */
export function maskSecret(secret: string): string {
  if (secret.length < 12) return "••••";
  return `${secret.slice(0, 3)}••••${secret.slice(-4)}`;
}
