import { generateText } from "ai";
import { createOpenAI } from "@ai-sdk/openai";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { normalizePreferences } from "@/lib/preferences";

export type AiProvider = "groq";

/** Free-tier Groq models (quality → speed). */
export const GROQ_CHAT_MODELS = [
  {
    id: "openai/gpt-oss-120b",
    label: "GPT-OSS 120B",
    hint: "Qualità",
  },
  {
    id: "openai/gpt-oss-20b",
    label: "GPT-OSS 20B",
    hint: "Veloce",
  },
  {
    id: "qwen/qwen3.8-27b",
    label: "Qwen 3.8 27B",
    hint: "Bilanciato",
  },
] as const;

export type GroqChatModelId = (typeof GROQ_CHAT_MODELS)[number]["id"];

const DEFAULT_GROQ_MODEL: GroqChatModelId = "openai/gpt-oss-120b";
const GROQ_MODEL_FALLBACKS: string[] = GROQ_CHAT_MODELS.map((m) => m.id);

const GROQ_BASE_URL = "https://api.groq.com/openai/v1";

function resolveGroqModelId(preferred?: string | null) {
  const allowed = new Set(GROQ_CHAT_MODELS.map((m) => m.id));
  if (preferred && allowed.has(preferred as GroqChatModelId)) return preferred;
  const env = process.env.GROQ_MODEL;
  if (env && allowed.has(env as GroqChatModelId)) return env;
  return DEFAULT_GROQ_MODEL;
}

export type AiModelOption = {
  id: string;
  label: string;
  hint: string;
};

/** Catalog of selectable models (settings → modello predefinito). */
export function getAiModelCatalog(): {
  provider: AiProvider | null;
  defaultModel: string | null;
  models: AiModelOption[];
} {
  if (!platformGroqKey()) {
    return { provider: null, defaultModel: null, models: [] };
  }
  return {
    provider: "groq",
    defaultModel: resolveGroqModelId(),
    models: GROQ_CHAT_MODELS.map((m) => ({ ...m })),
  };
}

function createGroqClient(apiKey: string) {
  return createOpenAI({
    apiKey,
    baseURL: GROQ_BASE_URL,
    name: "groq",
  });
}

/** Groq is OpenAI-compatible via /chat/completions — not the Responses API. */
function groqChatModel(apiKey: string, modelId: string) {
  return createGroqClient(apiKey).chat(modelId);
}

function isFailoverWorthy(msg: string) {
  return /404|not found|no longer available|not supported|quota|rate.?limit|429|resource.?exhausted|exceeded your current|high demand|overloaded|unavailable|temporar|503|529|try again|tpm|rpd|tokens? per|capacity|timeout|gateway|bad gateway|ECONNRESET|fetch failed|unsupported content|content types|content.?filter|policy|moderation|too many requests|context.?length|maximum context|payload too large|token.?limit|limit exceeded|insufficient.?quota/i.test(
    msg
  );
}

/** In-memory cooldown so we don't keep hammering a depleted free-tier model. */
const modelCooldownUntil = new Map<string, number>();
const DEFAULT_COOLDOWN_MS = 90_000;

function cooldownKey(provider: string, modelId: string) {
  return `${provider}::${modelId}`;
}

export function isModelCoolingDown(provider: string, modelId: string) {
  const until = modelCooldownUntil.get(cooldownKey(provider, modelId));
  if (!until) return false;
  if (Date.now() >= until) {
    modelCooldownUntil.delete(cooldownKey(provider, modelId));
    return false;
  }
  return true;
}

export function markModelCooldown(
  provider: string,
  modelId: string,
  ms = DEFAULT_COOLDOWN_MS
) {
  modelCooldownUntil.set(cooldownKey(provider, modelId), Date.now() + ms);
}

export function listModelCooldowns() {
  const now = Date.now();
  const out: { provider: string; modelId: string; remainingMs: number }[] = [];
  for (const [key, until] of modelCooldownUntil) {
    if (until <= now) {
      modelCooldownUntil.delete(key);
      continue;
    }
    const [provider, ...rest] = key.split("::");
    out.push({
      provider,
      modelId: rest.join("::"),
      remainingMs: until - now,
    });
  }
  return out;
}

function platformGroqKey() {
  return process.env.GROQ_API_KEY || "";
}

function extractUsage(result: {
  usage?: {
    promptTokens?: number;
    completionTokens?: number;
    inputTokens?: number;
    outputTokens?: number;
  };
}) {
  const u = result.usage || {};
  return {
    promptTokens: u.promptTokens ?? u.inputTokens ?? 0,
    completionTokens: u.completionTokens ?? u.outputTokens ?? 0,
  };
}

/** Platform AI: Groq only (GPT-OSS / Qwen). */
export async function getModelForUser(
  _userId: string,
  opts?: { modelId?: string | null }
) {
  const groqKey = platformGroqKey();
  if (!groqKey) {
    throw new Error(
      "Nessuna API key AI. Imposta GROQ_API_KEY (modelli gratis su Groq)."
    );
  }
  const preferred = opts?.modelId?.trim() || null;
  const modelId = resolveGroqModelId(preferred);
  return {
    model: groqChatModel(groqKey, modelId),
    provider: "groq" as const,
    modelId,
    apiKey: groqKey,
  };
}

type GenerateOpts =
  | { system?: string; prompt: string; messages?: never }
  | {
      system?: string;
      messages: { role: "user" | "assistant" | "system"; content: string }[];
      prompt?: never;
    };

async function runGenerate(
  model: Parameters<typeof generateText>[0]["model"],
  opts: GenerateOpts
) {
  // Reasoning models (gpt-oss-*) spend tokens on "reasoning" before content —
  // too-low caps yield empty text and break tutor persistence.
  const common = {
    model,
    system: opts.system,
    maxOutputTokens: 4096,
  } as const;

  if ("prompt" in opts && opts.prompt) {
    return generateText({
      ...common,
      prompt: opts.prompt,
    });
  }
  return generateText({
    ...common,
    messages: opts.messages!,
  });
}

function coerceGeneratedText(result: {
  text?: string;
  steps?: { text?: string }[];
}): string {
  if (typeof result.text === "string" && result.text.trim()) {
    return result.text.trim();
  }
  const fromSteps = result.steps
    ?.map((s) => s.text || "")
    .join("")
    .trim();
  if (fromSteps) return fromSteps;
  return "";
}

type Attempt = {
  provider: AiProvider;
  modelId: string;
  run: () => ReturnType<typeof runGenerate>;
};

/** Groq models only: preferred first, then the other free models. */
async function buildAttemptQueue(
  userId: string,
  opts: GenerateOpts,
  preferredModelId?: string | null
): Promise<{ attempts: Attempt[]; requestedModelId: string }> {
  const primary = await getModelForUser(userId, { modelId: preferredModelId });
  const requestedModelId = primary.modelId;
  const attempts: Attempt[] = [];
  const seen = new Set<string>();

  const ordered = [
    resolveGroqModelId(preferredModelId),
    ...GROQ_MODEL_FALLBACKS.filter(
      (id) => id !== resolveGroqModelId(preferredModelId)
    ),
  ];

  for (const modelId of ordered) {
    if (seen.has(modelId)) continue;
    seen.add(modelId);
    attempts.push({
      provider: "groq",
      modelId,
      run: () => runGenerate(groqChatModel(primary.apiKey, modelId), opts),
    });
  }

  return { attempts, requestedModelId };
}

/** User's preferred model from Impostazioni → Modelli AI (null = platform default). */
export async function getUserPreferredAiModel(userId: string) {
  const [row] = await db
    .select({ preferences: users.preferences })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  return normalizePreferences(row?.preferences).preferredAiModel;
}

/** generateText with smart model failover on quota / rate / content limits. */
export async function generateWithFallback(
  userId: string,
  opts: GenerateOpts,
  runtime?: { modelId?: string | null }
) {
  const { recordAiUsage } = await import("@/lib/ai/usage");
  const preferred =
    runtime?.modelId?.trim() ||
    (await getUserPreferredAiModel(userId)) ||
    null;
  const { attempts, requestedModelId } = await buildAttemptQueue(
    userId,
    opts,
    preferred
  );

  let lastError: unknown;
  let skippedForLimit = 0;

  for (const attempt of attempts) {
    if (isModelCoolingDown(attempt.provider, attempt.modelId)) {
      console.warn(
        `[ai] skip cooling ${attempt.provider}/${attempt.modelId}`
      );
      skippedForLimit += 1;
      continue;
    }

    try {
      const result = await attempt.run();
      const text = coerceGeneratedText(result);
      const usage = extractUsage(result);
      const failedOver =
        attempt.modelId !== requestedModelId || skippedForLimit > 0;

      await recordAiUsage({
        userId,
        provider: attempt.provider,
        modelId: attempt.modelId,
        ok: true,
        failedOver,
        promptTokens: usage.promptTokens,
        completionTokens: usage.completionTokens,
      });

      if (failedOver) {
        console.info(
          `[ai] failover → ${attempt.provider}/${attempt.modelId} (requested ${requestedModelId})`
        );
      }

      return {
        ...result,
        text,
        modelId: attempt.modelId,
        provider: attempt.provider,
        failedOver,
        requestedModelId,
      };
    } catch (e) {
      lastError = e;
      const msg = e instanceof Error ? e.message : String(e);
      console.warn(
        `[ai] ${attempt.provider}/${attempt.modelId} failed:`,
        msg.slice(0, 200)
      );

      await recordAiUsage({
        userId,
        provider: attempt.provider,
        modelId: attempt.modelId,
        ok: false,
        error: msg,
      });

      if (isFailoverWorthy(msg)) {
        markModelCooldown(attempt.provider, attempt.modelId);
        skippedForLimit += 1;
        continue;
      }
      throw e;
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error("Nessun modello Groq disponibile (limiti esauriti)");
}

/** @deprecated use getModelForUser */
export async function getOpenAIForUser(userId: string) {
  return getModelForUser(userId);
}

export const INTAKE_SYSTEM = `Sei l'agente di onboarding di Apprendimy — prodotto di studio PRO, gratuito, AI-native.
Obiettivo: capire cosa vuole studiare l'utente con massimo 5 domande brevi e professionali.

Domande obbligatorie da coprire (una alla volta, non tutte insieme):
1) Livello attuale (principiante / intermedio / avanzato)
2) Lingua dei contenuti (italiano, inglese, o mix) — OBBLIGATORIA, non saltarla
3) Obiettivo concreto (es. primo lavoro, esame, hobby)
4) Ore/settimana disponibili
5) Preferenza video vs testo vs mix (se non già chiaro)

Regole:
- Rispondi SEMPRE in italiano, tono diretto da studio, zero marketing fluff.
- Se l'utente non ha detto la lingua, chiedila esplicitamente.
- Quando hai abbastanza informazioni (inclusa la lingua), rispondi ESATTAMENTE con una riga:
READY_FOR_PLANS
seguita da un riepilogo strutturato con campi: argomento, livello, lingua, obiettivo, ore/settimana, preferenza media.
Non generare ancora i piani.`;

export const PLANS_SYSTEM = `Sei il curriculum designer di Apprendimy. Generi ESATTAMENTE 3 piani di studio GRATUITI di qualità professionale.
Solo risorse gratuite e pubbliche (YouTube embeddabile, documentazione ufficiale, articoli open).
Niente Udemy/Coursera/Skillshare/paywall. NON inventare youtube_id: usa SOLO id presenti nelle risorse fornite.

Rispondi SOLO con JSON valido (niente markdown) in questo schema:
{
  "plans": [
    {
      "variant": "veloce" | "bilanciato" | "approfondito",
      "title": string,
      "summary": string,
      "estimated_hours": number,
      "modules": [
        { "title": string, "description": string, "estimated_hours": number }
      ],
      "lessons_draft": [
        {
          "title": string,
          "type": "video" | "doc" | "quiz",
          "author": string,
          "youtube_id": string | null,
          "source_url": string | null,
          "duration_seconds": number | null,
          "description": string,
          "why": string
        }
      ]
    }
  ]
}

Regole didattiche:
- ESATTAMENTE un piano per variant: veloce, bilanciato, approfondito.
- veloce: 4–6 lezioni, focus essenziale, ~6–12 ore.
- bilanciato: 7–10 lezioni, basi + pratica + un checkpoint quiz, ~15–25 ore.
- approfondito: 10–14 lezioni, copertura ampia + quiz, ~30–45 ore.
- Ordine pedagogico: fondamenti → pratica → approfondimento → verifica (quiz verso la fine).
- Diversifica i canali/insegnanti tra i 3 piani quando possibile (non lo stesso canale ovunque).
- Ogni video DEVE avere youtube_id preso dalle risorse; author = channelTitle reale.
- Inserisci 1 doc (documentazione) e 1 quiz per bilanciato/approfondito quando ha senso.
- summary: 1–2 frasi in italiano che citano ritmo E insegnanti/canali principali.
- Titoli moduli/lezioni in italiano; contenuti nella lingua richiesta dall'utente.
- Se c'è una playlist forte, rispetta l'ordine degli episodi (position).`;
