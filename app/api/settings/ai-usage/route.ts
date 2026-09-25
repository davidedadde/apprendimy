import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import {
  getAiModelCatalog,
  getUserPreferredAiModel,
  listModelCooldowns,
} from "@/lib/ai/prompts";
import { listAiUsageForUser } from "@/lib/ai/usage";

export async function GET() {
  const user = await requireUser();
  if (!user) {
    return NextResponse.json({ error: "Non autenticato" }, { status: 401 });
  }

  const [models, catalog, cooldowns, preferredModel] = await Promise.all([
    listAiUsageForUser(user.id),
    Promise.resolve(getAiModelCatalog()),
    Promise.resolve(listModelCooldowns()),
    getUserPreferredAiModel(user.id),
  ]);

  const coolMap = new Map(
    cooldowns.map((c) => [`${c.provider}::${c.modelId}`, c.remainingMs])
  );

  const enriched = models.map((m) => ({
    ...m,
    label:
      catalog.models.find((c) => c.id === m.modelId)?.label ||
      m.modelId.split("/").pop() ||
      m.modelId,
    hint: catalog.models.find((c) => c.id === m.modelId)?.hint || null,
    coolingMs: coolMap.get(`${m.provider}::${m.modelId}`) || 0,
  }));

  // Include catalog models with zero usage so the tab shows all available ones
  for (const c of catalog.models) {
    if (
      !enriched.some(
        (m) => m.modelId === c.id && m.provider === (catalog.provider || "groq")
      )
    ) {
      enriched.push({
        provider: catalog.provider || "unknown",
        modelId: c.id,
        label: c.label,
        hint: c.hint,
        requests: 0,
        successes: 0,
        failures: 0,
        failovers: 0,
        promptTokens: 0,
        completionTokens: 0,
        totalTokens: 0,
        lastUsedAt: null,
        lastErrorAt: null,
        lastError: null,
        coolingMs: coolMap.get(`${catalog.provider}::${c.id}`) || 0,
      });
    }
  }

  const totals = enriched.reduce(
    (acc, m) => {
      acc.requests += m.requests;
      acc.successes += m.successes;
      acc.failures += m.failures;
      acc.failovers += m.failovers;
      acc.tokens += m.totalTokens;
      return acc;
    },
    { requests: 0, successes: 0, failures: 0, failovers: 0, tokens: 0 }
  );

  const preferredAllowed =
    preferredModel && catalog.models.some((m) => m.id === preferredModel)
      ? preferredModel
      : null;

  return NextResponse.json({
    provider: catalog.provider,
    defaultModel: catalog.defaultModel,
    preferredModel: preferredAllowed,
    effectiveModel: preferredAllowed || catalog.defaultModel,
    catalog: catalog.models,
    models: enriched.sort((a, b) => b.requests - a.requests),
    totals,
    cooldowns,
  });
}
