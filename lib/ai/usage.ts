import { and, eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { aiModelUsage } from "@/lib/db/schema";

export type AiUsageEvent = {
  userId: string;
  provider: string;
  modelId: string;
  ok: boolean;
  /** This request used a different model than the one originally requested. */
  failedOver?: boolean;
  promptTokens?: number;
  completionTokens?: number;
  error?: string | null;
};

export async function recordAiUsage(event: AiUsageEvent) {
  const now = new Date();
  const prompt = Math.max(0, Math.floor(event.promptTokens || 0));
  const completion = Math.max(0, Math.floor(event.completionTokens || 0));
  const err = event.error?.slice(0, 280) || null;

  try {
    const existing = await db
      .select({ id: aiModelUsage.id })
      .from(aiModelUsage)
      .where(
        and(
          eq(aiModelUsage.userId, event.userId),
          eq(aiModelUsage.provider, event.provider),
          eq(aiModelUsage.modelId, event.modelId)
        )
      )
      .limit(1);

    if (existing[0]) {
      await db
        .update(aiModelUsage)
        .set({
          requests: sql`${aiModelUsage.requests} + 1`,
          successes: event.ok
            ? sql`${aiModelUsage.successes} + 1`
            : aiModelUsage.successes,
          failures: event.ok
            ? aiModelUsage.failures
            : sql`${aiModelUsage.failures} + 1`,
          failovers: event.failedOver
            ? sql`${aiModelUsage.failovers} + 1`
            : aiModelUsage.failovers,
          promptTokens: sql`${aiModelUsage.promptTokens} + ${prompt}`,
          completionTokens: sql`${aiModelUsage.completionTokens} + ${completion}`,
          lastUsedAt: event.ok ? now : aiModelUsage.lastUsedAt,
          lastErrorAt: event.ok ? aiModelUsage.lastErrorAt : now,
          lastError: event.ok ? aiModelUsage.lastError : err,
          updatedAt: now,
        })
        .where(eq(aiModelUsage.id, existing[0].id));
      return;
    }

    await db.insert(aiModelUsage).values({
      userId: event.userId,
      provider: event.provider,
      modelId: event.modelId,
      requests: 1,
      successes: event.ok ? 1 : 0,
      failures: event.ok ? 0 : 1,
      failovers: event.failedOver ? 1 : 0,
      promptTokens: prompt,
      completionTokens: completion,
      lastUsedAt: event.ok ? now : null,
      lastErrorAt: event.ok ? null : now,
      lastError: event.ok ? null : err,
    });
  } catch (e) {
    console.warn(
      "[ai/usage] record failed:",
      e instanceof Error ? e.message : e
    );
  }
}

export async function listAiUsageForUser(userId: string) {
  try {
    const rows = await db
      .select()
      .from(aiModelUsage)
      .where(eq(aiModelUsage.userId, userId));

    return rows
      .map((r) => ({
        provider: r.provider,
        modelId: r.modelId,
        requests: r.requests,
        successes: r.successes,
        failures: r.failures,
        failovers: r.failovers,
        promptTokens: r.promptTokens,
        completionTokens: r.completionTokens,
        totalTokens: r.promptTokens + r.completionTokens,
        lastUsedAt: r.lastUsedAt?.toISOString() || null,
        lastErrorAt: r.lastErrorAt?.toISOString() || null,
        lastError: r.lastError,
      }))
      .sort((a, b) => b.requests - a.requests);
  } catch (e) {
    console.warn(
      "[ai/usage] list failed:",
      e instanceof Error ? e.message : e
    );
    return [];
  }
}
