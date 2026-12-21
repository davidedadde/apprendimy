import { Agent as HttpAgent } from "node:http";
import { Agent as HttpsAgent } from "node:https";
import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadBucketCommand,
  ListObjectsV2Command,
  PutBucketCorsCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { eq } from "drizzle-orm";
import { decryptSecret, encryptSecret, maskKey } from "@/lib/crypto";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { assertPublicUrl, publicLookup } from "@/lib/net/safe-fetch";

export type UserStorageConfig = {
  provider: "r2" | "s3" | "other";
  endpoint: string;
  region: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
  /** Public CDN / custom domain base (optional). */
  publicBaseUrl: string | null;
  /** Soft quota in GB declared by the user (R2 does not expose account quota). */
  quotaGb: number;
};

export type UserStoragePublic = {
  connected: boolean;
  provider: UserStorageConfig["provider"] | null;
  endpoint: string | null;
  region: string | null;
  bucket: string | null;
  accessKeyMasked: string | null;
  publicBaseUrl: string | null;
  quotaGb: number;
  usedBytes: number;
  usedMb: number;
  availableBytes: number | null;
  availableMb: number | null;
  objectCount: number;
  ok: boolean;
  error: string | null;
};

const STORAGE_KEY = "s3";
const DEFAULT_QUOTA_GB = 10;

export function userStoragePrefix(userId: string) {
  return `apprendimy/${userId}/`;
}

function normalizeEndpoint(raw: string) {
  const trimmed = raw.trim().replace(/\/+$/, "");
  if (!trimmed) throw new Error("Endpoint obbligatorio");
  const withProto = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;
  const u = new URL(withProto);
  if (!/^https?:$/i.test(u.protocol)) throw new Error("Endpoint non valido");
  return u.toString().replace(/\/+$/, "");
}

function normalizePublicBase(raw: string | null | undefined) {
  if (!raw?.trim()) return null;
  const withProto = /^https?:\/\//i.test(raw.trim())
    ? raw.trim()
    : `https://${raw.trim()}`;
  const u = new URL(withProto);
  if (!/^https?:$/i.test(u.protocol)) throw new Error("URL pubblico non valido");
  return u.toString().replace(/\/+$/, "");
}

export function parseStorageInput(body: {
  provider?: string;
  endpoint?: string;
  region?: string;
  bucket?: string;
  accessKeyId?: string;
  secretAccessKey?: string;
  publicBaseUrl?: string | null;
  quotaGb?: number;
}): UserStorageConfig {
  const endpoint = normalizeEndpoint(String(body.endpoint || ""));
  const bucket = String(body.bucket || "").trim();
  const accessKeyId = String(body.accessKeyId || "").trim();
  const secretAccessKey = String(body.secretAccessKey || "").trim();
  if (!bucket) throw new Error("Bucket obbligatorio");
  if (!accessKeyId) throw new Error("Access Key ID obbligatorio");
  if (!secretAccessKey) throw new Error("Secret Access Key obbligatorio");

  const providerRaw = String(body.provider || "r2").toLowerCase();
  const provider: UserStorageConfig["provider"] =
    providerRaw === "s3" || providerRaw === "other" ? providerRaw : "r2";

  const quotaGb = Math.min(
    10_000,
    Math.max(0.1, Number(body.quotaGb) || DEFAULT_QUOTA_GB)
  );

  return {
    provider,
    endpoint,
    region: String(body.region || "auto").trim() || "auto",
    bucket,
    accessKeyId,
    secretAccessKey,
    publicBaseUrl: normalizePublicBase(body.publicBaseUrl),
    quotaGb,
  };
}

export async function getUserStorageConfig(
  userId: string
): Promise<UserStorageConfig | null> {
  const [row] = await db
    .select({ encryptedApiKeys: users.encryptedApiKeys })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  const enc = row?.encryptedApiKeys?.[STORAGE_KEY];
  if (!enc) return null;
  try {
    const parsed = JSON.parse(decryptSecret(enc)) as UserStorageConfig;
    if (!parsed?.endpoint || !parsed?.bucket || !parsed?.accessKeyId) {
      return null;
    }
    return {
      ...parsed,
      quotaGb: parsed.quotaGb || DEFAULT_QUOTA_GB,
      publicBaseUrl: parsed.publicBaseUrl || null,
      region: parsed.region || "auto",
      provider: parsed.provider || "r2",
    };
  } catch {
    return null;
  }
}

export async function saveUserStorageConfig(
  userId: string,
  config: UserStorageConfig
) {
  const [row] = await db
    .select({ encryptedApiKeys: users.encryptedApiKeys })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  const next = { ...(row?.encryptedApiKeys || {}) };
  next[STORAGE_KEY] = encryptSecret(JSON.stringify(config));
  await db
    .update(users)
    .set({ encryptedApiKeys: next, updatedAt: new Date() })
    .where(eq(users.id, userId));
}

export async function clearUserStorageConfig(userId: string) {
  const [row] = await db
    .select({ encryptedApiKeys: users.encryptedApiKeys })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  const next = { ...(row?.encryptedApiKeys || {}) };
  delete next[STORAGE_KEY];
  await db
    .update(users)
    .set({ encryptedApiKeys: next, updatedAt: new Date() })
    .where(eq(users.id, userId));
}

/** The endpoint is user supplied: never let it reach the private network. */
const storageAgents = {
  httpAgent: new HttpAgent({ keepAlive: true, lookup: publicLookup }),
  httpsAgent: new HttpsAgent({ keepAlive: true, lookup: publicLookup }),
};

export function createUserS3Client(config: UserStorageConfig) {
  assertPublicUrl(config.endpoint);
  return new S3Client({
    region: config.region || "auto",
    endpoint: config.endpoint,
    forcePathStyle: true,
    requestHandler: storageAgents,
    credentials: {
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
    },
    // Browser PUT to presigned URLs fails if the SDK attaches CRC32 checksums.
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
  });
}

export async function testUserStorage(config: UserStorageConfig) {
  const client = createUserS3Client(config);
  await client.send(new HeadBucketCommand({ Bucket: config.bucket }));
}

/** Allow browser PUT/GET from any origin (presigned uploads + public reads). */
export async function ensureBrowserUploadCors(config: UserStorageConfig) {
  const client = createUserS3Client(config);
  await client.send(
    new PutBucketCorsCommand({
      Bucket: config.bucket,
      CORSConfiguration: {
        CORSRules: [
          {
            AllowedOrigins: ["*"],
            AllowedMethods: ["GET", "PUT", "HEAD"],
            AllowedHeaders: ["*"],
            ExposeHeaders: ["ETag", "Content-Length", "Content-Type"],
            MaxAgeSeconds: 3600,
          },
        ],
      },
    })
  );
}

export async function putUserObject(opts: {
  userId: string;
  kind: "video" | "cover" | "file" | "image";
  fileName: string;
  contentType: string;
  body: Buffer | Uint8Array;
}): Promise<{ key: string; publicUrl: string }> {
  const config = await getUserStorageConfig(opts.userId);
  if (!config) {
    throw new Error(
      "Collega uno storage privato (R2 / S3) nelle Impostazioni → Spazio dati."
    );
  }

  const contentLength = opts.body.byteLength;
  const maxBytes =
    opts.kind === "video" ? 2 * 1024 * 1024 * 1024 : 40 * 1024 * 1024;
  if (contentLength <= 0 || contentLength > maxBytes) {
    throw new Error(
      opts.kind === "video"
        ? "Il video deve essere tra 1 byte e 2 GB."
        : "Il file deve essere tra 1 byte e 40 MB."
    );
  }

  const usage = await measureUserStorageUsage(opts.userId, config);
  const quotaBytes = config.quotaGb * 1024 * 1024 * 1024;
  if (usage.usedBytes + contentLength > quotaBytes) {
    throw new Error(
      `Spazio insufficiente: usati ${(usage.usedBytes / (1024 * 1024)).toFixed(0)} MB di ${config.quotaGb} GB.`
    );
  }

  const key = buildObjectKey(opts.userId, opts.kind, opts.fileName);
  const client = createUserS3Client(config);
  await client.send(
    new PutObjectCommand({
      Bucket: config.bucket,
      Key: key,
      Body: opts.body,
      ContentType: opts.contentType || "application/octet-stream",
      ContentLength: contentLength,
    })
  );

  return { key, publicUrl: publicUrlForObject(config, key) };
}

export async function measureUserStorageUsage(
  userId: string,
  config: UserStorageConfig
): Promise<{ usedBytes: number; objectCount: number }> {
  const client = createUserS3Client(config);
  const prefix = userStoragePrefix(userId);
  let usedBytes = 0;
  let objectCount = 0;
  let token: string | undefined;

  do {
    const res = await client.send(
      new ListObjectsV2Command({
        Bucket: config.bucket,
        Prefix: prefix,
        ContinuationToken: token,
        MaxKeys: 1000,
      })
    );
    for (const obj of res.Contents || []) {
      usedBytes += obj.Size || 0;
      objectCount += 1;
    }
    token = res.IsTruncated ? res.NextContinuationToken : undefined;
  } while (token);

  return { usedBytes, objectCount };
}

export async function getUserStoragePublic(
  userId: string
): Promise<UserStoragePublic> {
  const config = await getUserStorageConfig(userId);
  if (!config) {
    return {
      connected: false,
      provider: null,
      endpoint: null,
      region: null,
      bucket: null,
      accessKeyMasked: null,
      publicBaseUrl: null,
      quotaGb: DEFAULT_QUOTA_GB,
      usedBytes: 0,
      usedMb: 0,
      availableBytes: null,
      availableMb: null,
      objectCount: 0,
      ok: false,
      error: null,
    };
  }

  try {
    await testUserStorage(config);
    const usage = await measureUserStorageUsage(userId, config);
    const quotaBytes = config.quotaGb * 1024 * 1024 * 1024;
    const availableBytes = Math.max(0, quotaBytes - usage.usedBytes);
    return {
      connected: true,
      provider: config.provider,
      endpoint: config.endpoint,
      region: config.region,
      bucket: config.bucket,
      accessKeyMasked: maskKey(config.accessKeyId),
      publicBaseUrl: config.publicBaseUrl,
      quotaGb: config.quotaGb,
      usedBytes: usage.usedBytes,
      usedMb: Number((usage.usedBytes / (1024 * 1024)).toFixed(2)),
      availableBytes,
      availableMb: Number((availableBytes / (1024 * 1024)).toFixed(2)),
      objectCount: usage.objectCount,
      ok: true,
      error: null,
    };
  } catch (e) {
    return {
      connected: true,
      provider: config.provider,
      endpoint: config.endpoint,
      region: config.region,
      bucket: config.bucket,
      accessKeyMasked: maskKey(config.accessKeyId),
      publicBaseUrl: config.publicBaseUrl,
      quotaGb: config.quotaGb,
      usedBytes: 0,
      usedMb: 0,
      availableBytes: null,
      availableMb: null,
      objectCount: 0,
      ok: false,
      error:
        e instanceof Error
          ? e.message.slice(0, 200)
          : "Connessione allo storage fallita",
    };
  }
}

function sanitizeFileName(name: string) {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80) || "file";
}

export function buildObjectKey(
  userId: string,
  kind: "video" | "cover" | "file" | "image",
  fileName: string
) {
  const safe = sanitizeFileName(fileName);
  const id =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return `${userStoragePrefix(userId)}${kind}/${id}-${safe}`;
}

export function publicUrlForObject(
  config: UserStorageConfig,
  key: string
): string {
  if (config.publicBaseUrl) {
    return `${config.publicBaseUrl}/${key
      .split("/")
      .map(encodeURIComponent)
      .join("/")}`;
  }
  // Path-style S3/R2 URL (needs public bucket or signed playback)
  return `${config.endpoint.replace(/\/+$/, "")}/${config.bucket}/${key
    .split("/")
    .map(encodeURIComponent)
    .join("/")}`;
}

/** Extract object key from a stored public/path-style URL if it belongs to this config. */
export function keyFromStoredUrl(
  config: UserStorageConfig,
  url: string
): string | null {
  try {
    const u = new URL(url);
    if (config.publicBaseUrl) {
      const base = new URL(config.publicBaseUrl);
      if (u.origin !== base.origin) return null;
      const basePath = base.pathname.replace(/\/+$/, "");
      let path = u.pathname;
      if (basePath && path.startsWith(basePath)) {
        path = path.slice(basePath.length);
      }
      const key = decodeURIComponent(path.replace(/^\/+/, ""));
      return key.startsWith("apprendimy/") ? key : null;
    }
    // path-style: /bucket/apprendimy/...
    const parts = u.pathname.replace(/^\/+/, "").split("/");
    if (parts[0] !== config.bucket) return null;
    const key = decodeURIComponent(parts.slice(1).join("/"));
    return key.startsWith("apprendimy/") ? key : null;
  } catch {
    return null;
  }
}

export async function createPresignedDownload(
  userId: string,
  keyOrUrl: string,
  expiresIn = 60 * 60 * 6
): Promise<string | null> {
  const config = await getUserStorageConfig(userId);
  if (!config) return null;

  let key = keyOrUrl;
  if (/^https?:\/\//i.test(keyOrUrl)) {
    const extracted = keyFromStoredUrl(config, keyOrUrl);
    if (!extracted || !extracted.startsWith(userStoragePrefix(userId))) {
      return null;
    }
    key = extracted;
  } else if (!key.startsWith(userStoragePrefix(userId))) {
    return null;
  }

  // Public CDN already works without signing
  if (config.publicBaseUrl) {
    return publicUrlForObject(config, key);
  }

  const client = createUserS3Client(config);
  return getSignedUrl(
    client,
    new GetObjectCommand({ Bucket: config.bucket, Key: key }),
    { expiresIn }
  );
}

export async function createPresignedUpload(opts: {
  userId: string;
  kind: "video" | "cover" | "file" | "image";
  fileName: string;
  contentType: string;
  contentLength: number;
}) {
  const config = await getUserStorageConfig(opts.userId);
  if (!config) {
    throw new Error(
      "Collega uno storage privato (R2 / S3) nelle Impostazioni → Spazio dati."
    );
  }

  const maxBytes =
    opts.kind === "video" ? 2 * 1024 * 1024 * 1024 : 40 * 1024 * 1024;
  if (opts.contentLength <= 0 || opts.contentLength > maxBytes) {
    throw new Error(
      opts.kind === "video"
        ? "Il video deve essere tra 1 byte e 2 GB."
        : "Il file deve essere tra 1 byte e 40 MB."
    );
  }

  const usage = await measureUserStorageUsage(opts.userId, config);
  const quotaBytes = config.quotaGb * 1024 * 1024 * 1024;
  if (usage.usedBytes + opts.contentLength > quotaBytes) {
    throw new Error(
      `Spazio insufficiente: usati ${(usage.usedBytes / (1024 * 1024)).toFixed(0)} MB di ${config.quotaGb} GB.`
    );
  }

  const key = buildObjectKey(opts.userId, opts.kind, opts.fileName);
  const client = createUserS3Client(config);
  const command = new PutObjectCommand({
    Bucket: config.bucket,
    Key: key,
    ContentType: opts.contentType || "application/octet-stream",
  });
  const uploadUrl = await getSignedUrl(client, command, {
    expiresIn: 60 * 30,
    // Keep signed headers minimal so browser XHR matches the signature.
    unhoistableHeaders: new Set(["x-amz-checksum-crc32", "x-amz-sdk-checksum-algorithm"]),
  });

  return {
    key,
    uploadUrl,
    publicUrl: publicUrlForObject(config, key),
    expiresIn: 60 * 30,
  };
}

export async function deleteUserObject(userId: string, key: string) {
  const config = await getUserStorageConfig(userId);
  if (!config) return;
  const prefix = userStoragePrefix(userId);
  if (!key.startsWith(prefix)) {
    throw new Error("Chiave non consentita");
  }
  const client = createUserS3Client(config);
  await client.send(
    new DeleteObjectCommand({ Bucket: config.bucket, Key: key })
  );
}
