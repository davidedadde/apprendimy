import { and, eq, sql } from "drizzle-orm";
import { decryptSecret, encryptSecret, needsRotation } from "@/lib/crypto";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";

/** Credentials users store in `users.encrypted_api_keys`. */
export type UserSecretName = "openai" | "s3";

const contextFor = (userId: string, name: UserSecretName) =>
  `user:${userId}:${name}`;

const withSecret = (name: UserSecretName, payload: string) =>
  sql`${users.encryptedApiKeys} || ${JSON.stringify({ [name]: payload })}::jsonb`;

/** Returns null when nothing is stored. Throws when it cannot be decrypted. */
export async function getUserSecret(
  userId: string,
  name: UserSecretName
): Promise<string | null> {
  const [row] = await db
    .select({ encryptedApiKeys: users.encryptedApiKeys })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  const payload = row?.encryptedApiKeys?.[name];
  if (!payload) return null;

  const context = contextFor(userId, name);
  const value = decryptSecret(payload, context);

  if (needsRotation(payload)) {
    try {
      // Only replace the value just read, not a newer one saved meanwhile.
      await db
        .update(users)
        .set({ encryptedApiKeys: withSecret(name, encryptSecret(value, context)) })
        .where(
          and(
            eq(users.id, userId),
            sql`${users.encryptedApiKeys} ->> ${name}::text = ${payload}`
          )
        );
    } catch {
      console.warn(`[user-secrets] rotation of "${name}" failed, will retry`);
    }
  }
  return value;
}

export async function setUserSecret(
  userId: string,
  name: UserSecretName,
  value: string
): Promise<void> {
  const payload = encryptSecret(value, contextFor(userId, name));
  await db
    .update(users)
    .set({ encryptedApiKeys: withSecret(name, payload), updatedAt: new Date() })
    .where(eq(users.id, userId));
}

export async function deleteUserSecret(
  userId: string,
  name: UserSecretName
): Promise<void> {
  await db
    .update(users)
    .set({
      encryptedApiKeys: sql`${users.encryptedApiKeys} - ${name}::text`,
      updatedAt: new Date(),
    })
    .where(eq(users.id, userId));
}
