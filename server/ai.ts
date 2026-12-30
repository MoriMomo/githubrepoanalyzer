import { auditBulletRisk, enforceGrounding } from "@proofcheck/core";
import type {
  Bullet,
  Claim,
  LlmProvider,
  SignalSet,
  TruthDrillQuestion,
} from "../app/types/index.js";
import { buildStage1Prompt, buildStage2Prompt, MODEL } from "../app/lib/prompts.js";
import {
  generateSimulationBullets,
  generateSimulationClaims,
} from "../app/lib/fallback.js";
import { parseAIJson } from "../app/lib/utils.js";
import type { ServerConfig } from "./config.js";
import type { AuthUserRow } from "./middleware.js";
import { decryptSecret } from "./security.js";

export type EngineMode = LlmProvider | "deterministic";

export interface ResolvedAiConfig {
  effectiveConfig: ServerConfig;
  configuredProviders: LlmProvider[];
  activeSource: "user_key" | "server_env" | "deterministic";
}

export function resolveEffectiveConfig(
  config: ServerConfig,
  user: AuthUserRow | null,
): ResolvedAiConfig {
  const effectiveConfig: ServerConfig = { ...config };
  let activeSource: "user_key" | "server_env" | "deterministic" = "deterministic";

  const hasServerEnv = Boolean(
    config.openaiApiKey ||
      config.geminiApiKey ||
      config.anthropicApiKey ||
      config.openrouterApiKey,
  );
  if (hasServerEnv) {
    activeSource = "server_env";
  }

  if (user?.llm_api_key_enc && user.llm_provider) {
    try {
      const decrypted = decryptSecret(user.llm_api_key_enc, config.secret).trim();
      if (decrypted) {
        if (user.llm_provider === "openai") effectiveConfig.openaiApiKey = decrypted;
        if (user.llm_provider === "gemini") effectiveConfig.geminiApiKey = decrypted;
        if (user.llm_provider === "anthropic") effectiveConfig.anthropicApiKey = decrypted;
        if (user.llm_provider === "openrouter") effectiveConfig.openrouterApiKey = decrypted;
        activeSource = "user_key";
      }
    } catch {
      // Ignore corrupted user key and fall back to server env / deterministic
    }
  }

  const configuredProviders: LlmProvider[] = [];
  if (effectiveConfig.openaiApiKey) configuredProviders.push("openai");
  if (effectiveConfig.geminiApiKey) configuredProviders.push("gemini");
  if (effectiveConfig.anthropicApiKey) configuredProviders.push("anthropic");
  if (effectiveConfig.openrouterApiKey) configuredProviders.push("openrouter");

  return { effectiveConfig, configuredProviders, activeSource };
}

function getProviderOrder(requestedModel: string): LlmProvider[] {
  if (requestedModel.startsWith("openrouter/")) {
    return ["openrouter", "openai", "gemini", "anthropic"];
  }
  if (requestedModel.startsWith("gemini-")) {
    return ["gemini", "openrouter", "openai", "anthropic"];
  }
  if (requestedModel.startsWith("claude-")) {
    return ["anthropic", "openrouter", "openai", "gemini"];
  }
  return ["openai", "openrouter", "gemini", "anthropic"];
}

function resolveModelForProvider(provider: LlmProvider, requestedModel: string): string {
  if (provider === "openai") {
    return requestedModel.startsWith("gpt-") ? requestedModel : "gpt-4o-mini";
  }
  if (provider === "gemini") {
    return requestedModel.startsWith("gemini-") ? requestedModel : "gemini-2.5-flash";
  }
  if (provider === "anthropic") {
    return requestedModel.startsWith("claude-") ? requestedModel : "claude-sonnet-4-20250514";
  }
  if (requestedModel.startsWith("openrouter/")) {
    return requestedModel;
  }
  if (requestedModel.startsWith("gpt-")) return `openai/${requestedModel}`;
  if (requestedModel.startsWith("gemini-")) return `google/${requestedModel}`;
  if (requestedModel.startsWith("claude-")) return `anthropic/${requestedModel}`;
  return "openrouter/auto";
}

async function callOpenAICompatible<T>(
  url: string,
  headers: Record<string, string>,
  label: string,
  engineMode: LlmProvider,
  model: string,
  prompt: string,
): Promise<{ data: T; engineMode: LlmProvider; model: string } | { error: string }> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify({
      model,
      temperature: 0.2,
      messages: [{ role: "user", content: prompt }],
    }),
  });
  if (!res.ok) return { error: `${label} returned HTTP ${res.status}` };
  const json = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const parsed = parseAIJson<T>(json.choices?.[0]?.message?.content);
  if (!parsed) return { error: `${label} returned non-JSON output` };
  return { data: parsed, engineMode, model };
}

async function callSingleProvider<T>(
  provider: LlmProvider,
  prompt: string,
  requestedModel: string,
  config: ServerConfig,
): Promise<{ data: T; engineMode: LlmProvider; model: string } | { error: string }> {
  const model = resolveModelForProvider(provider, requestedModel);

  try {
    if (provider === "openai") {
      if (!config.openaiApiKey) return { error: "OpenAI API key not configured" };
      return await callOpenAICompatible<T>(
        "https://api.openai.com/v1/chat/completions",
        { Authorization: `Bearer ${config.openaiApiKey}` },
        "OpenAI",
        "openai",
        model,
        prompt,
      );
    }

    if (provider === "openrouter") {
      if (!config.openrouterApiKey) return { error: "OpenRouter API key not configured" };
      return await callOpenAICompatible<T>(
        "https://openrouter.ai/api/v1/chat/completions",
        {
          Authorization: `Bearer ${config.openrouterApiKey}`,
          "HTTP-Referer": config.appUrl,
          "X-Title": "Proof",
        },
        "OpenRouter",
        "openrouter",
        model,
        prompt,
      );
    }

    if (provider === "gemini") {
      if (!config.geminiApiKey) return { error: "Gemini API key not configured" };
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(config.geminiApiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { temperature: 0.2 },
          }),
        },
      );
      if (!res.ok) return { error: `Gemini returned HTTP ${res.status}` };
      const json = (await res.json()) as {
        candidates?: Array<{
          content?: { parts?: Array<{ text?: string }> };
        }>;
      };
      const parsed = parseAIJson<T>(json.candidates?.[0]?.content?.parts?.[0]?.text);
      if (!parsed) return { error: "Gemini returned non-JSON output" };
      return { data: parsed, engineMode: "gemini", model };
    }

    if (!config.anthropicApiKey) return { error: "Anthropic API key not configured" };
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": config.anthropicApiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model,
        max_tokens: 1800,
        temperature: 0.2,
        messages: [{ role: "user", content: prompt }],
      }),
    });
    if (!res.ok) return { error: `Anthropic returned HTTP ${res.status}` };
    const json = (await res.json()) as {
      content?: Array<{ text?: string }>;
    };
    const parsed = parseAIJson<T>(json.content?.[0]?.text);
    if (!parsed) return { error: "Anthropic returned non-JSON output" };
    return { data: parsed, engineMode: "anthropic", model };
  } catch (err) {
    return {
      error: `${provider} request failed: ${err instanceof Error ? err.message : "network error"}`,
    };
  }
}

async function callProviderJson<T>(
  prompt: string,
  requestedModel: string,
  config: ServerConfig,
): Promise<{
  data: T | null;
  engineMode: EngineMode;
  model: string;
  fallbackReason?: string;
}> {
  const order = getProviderOrder(requestedModel);
  const available = order.filter((p) => {
    if (p === "openai") return Boolean(config.openaiApiKey);
    if (p === "gemini") return Boolean(config.geminiApiKey);
    if (p === "anthropic") return Boolean(config.anthropicApiKey);
    return Boolean(config.openrouterApiKey);
  });

  if (available.length === 0) {
    return {
      data: null,
      engineMode: "deterministic",
      model: requestedModel,
      fallbackReason: "No LLM API key configured (running deterministic engine)",
    };
  }

  const errors: string[] = [];
  for (const provider of available) {
    const res = await callSingleProvider<T>(provider, prompt, requestedModel, config);
    if ("data" in res) {
      return {
        data: res.data,
        engineMode: res.engineMode,
        model: res.model,
      };
    }
    errors.push(res.error);
  }

  return {
    data: null,
    engineMode: "deterministic",
    model: requestedModel,
    fallbackReason: errors.join("; "),
  };
}

export async function testLlmConnection(
  requestedModel: string | undefined,
  config: ServerConfig,
): Promise<{
  ok: boolean;
  engineMode: EngineMode;
  model: string;
  latencyMs: number;
  error?: string;
}> {
  const model = requestedModel || MODEL;
  const started = Date.now();
  const prompt = 'Respond with JSON only: {"ok":true,"echo":"proof"}';
  const res = await callProviderJson<{ ok?: boolean; echo?: string }>(prompt, model, config);
  const latencyMs = Date.now() - started;

  if (res.data && res.engineMode !== "deterministic") {
    return {
      ok: true,
      engineMode: res.engineMode,
      model: res.model,
      latencyMs,
    };
  }

  return {
    ok: false,
    engineMode: "deterministic",
    model,
    latencyMs,
    error: res.fallbackReason || "Live LLM connection failed",
  };
}

export async function runStage1(
  signals: SignalSet,
  requestedModel: string | undefined,
  config: ServerConfig,
): Promise<{
  claims: Claim[];
  questions: TruthDrillQuestion[];
  engineMode: EngineMode;
  modelUsed: string;
  fallbackReason?: string;
}> {
  const modelUsed = requestedModel || MODEL;
  const prompt = buildStage1Prompt(signals);

  const live = await callProviderJson<{
    claims: Claim[];
    questions: TruthDrillQuestion[];
  }>(prompt, modelUsed, config);

  if (live.data && Array.isArray(live.data.claims) && live.data.claims.length > 0) {
    return {
      claims: live.data.claims,
      questions: live.data.questions || [],
      engineMode: live.engineMode,
      modelUsed: live.model,
    };
  }

  const sim = generateSimulationClaims(signals);
  return {
    claims: sim.claims,
    questions: sim.questions,
    engineMode: "deterministic",
    modelUsed,
    fallbackReason: live.fallbackReason,
  };
}

export async function runStage2(
  signals: SignalSet,
  claims: Claim[],
  drillAnswers: Record<string, string>,
  requestedModel: string | undefined,
  config: ServerConfig,
): Promise<{
  bullets: Bullet[];
  engineMode: EngineMode;
  modelUsed: string;
  fallbackReason?: string;
}> {
  const modelUsed = requestedModel || MODEL;
  const prompt = buildStage2Prompt(signals, claims, drillAnswers);

  let rawBullets: Bullet[] = [];
  let engineMode: EngineMode = "deterministic";
  let resolvedModel = modelUsed;
  let fallbackReason: string | undefined;

  const live = await callProviderJson<Bullet[]>(prompt, modelUsed, config);
  if (live.data && Array.isArray(live.data) && live.data.length > 0) {
    rawBullets = live.data;
    engineMode = live.engineMode;
    resolvedModel = live.model;
  } else {
    rawBullets = generateSimulationBullets(signals, claims, drillAnswers);
    fallbackReason = live.fallbackReason;
  }

  // Mandatory server-side §8 Anti-Fabrication Grounding Pass
  const groundedCorpus =
    (signals.rawSource || "") + " " + Object.values(drillAnswers || {}).join(" ");
  const validatedBullets = enforceGrounding(rawBullets, groundedCorpus);

  return {
    bullets: validatedBullets,
    engineMode,
    modelUsed: resolvedModel,
    fallbackReason,
  };
}

export interface HotseatEvaluation {
  verdict: "DEFENSIBLE" | "NEEDS REFINEMENT" | "FABRICATION RISK";
  groundingScore: number;
  feedback: string;
  coachingTip: string;
  engineMode: EngineMode;
  fallbackReason?: string;
}

export async function runHotseat(
  bullet: Bullet,
  candidateResponse: string,
  requestedModel: string | undefined,
  config: ServerConfig,
): Promise<HotseatEvaluation> {
  const modelUsed = requestedModel || MODEL;
  const prompt = `You are a cynical, senior technical interviewer at a top infrastructure company.
You are interviewing a candidate who has this bullet point on their resume:
"${bullet.text}"

You asked them:
"${bullet.defense.question}"

The candidate just replied:
"${candidateResponse}"

EVALUATE the candidate's spoken defense based on strict technical reality:
1. Did they stay grounded in real mechanisms, or did they invent numbers, fake metrics, or buzzwords?
2. Is the response technically coherent and defensible?
3. Assign a verdict: "DEFENSIBLE" (truthful & solid), "NEEDS REFINEMENT" (vague), or "FABRICATION RISK" (invented unmeasured claims).

Return JSON ONLY:
{
  "verdict": "DEFENSIBLE" | "NEEDS REFINEMENT" | "FABRICATION RISK",
  "groundingScore": 8,
  "feedback": "Concise 1-2 sentence feedback on their answer.",
  "coachingTip": "One actionable suggestion to sound more natural and truthful."
}`;

  const live = await callProviderJson<Omit<HotseatEvaluation, "engineMode">>(
    prompt,
    modelUsed,
    config,
  );
  if (live.data && live.data.verdict) {
    return {
      ...live.data,
      engineMode: live.engineMode,
    };
  }

  // Deterministic evaluation using @proofcheck/core auditBulletRisk
  const corpus = `${bullet.text} ${bullet.grounding.join(" ")} ${bullet.defense.script}`;
  const risk = auditBulletRisk(candidateResponse, corpus);
  const lower = candidateResponse.toLowerCase();
  const hasMechanismSignal =
    /(redis|postgres|sql|cache|ttl|lock|queue|index|docker|ci|middleware|retry|timeout|schema|migration|test)/.test(
      lower,
    );

  if (risk.ungroundedHits.length > 0 || risk.fluffHits.length > 0) {
    return {
      verdict: "FABRICATION RISK",
      groundingScore: 4,
      feedback: `Spoken answer introduces unverified claims (${[...risk.ungroundedHits, ...risk.fluffHits].join(", ")}) not backed by your bullet's evidence.`,
      coachingTip:
        "Drop unmeasured percentages or buzzwords and explain the exact data structure or failure path instead.",
      engineMode: "deterministic",
      fallbackReason: live.fallbackReason,
    };
  }

  if (hasMechanismSignal && candidateResponse.trim().length >= 30) {
    return {
      verdict: "DEFENSIBLE",
      groundingScore: 9,
      feedback:
        "Solid explanation anchored in real engineering mechanisms without fabricated metrics.",
      coachingTip:
        "Keep answers concise: state the architectural trade-off first, then cite your file anchor.",
      engineMode: "deterministic",
      fallbackReason: live.fallbackReason,
    };
  }

  return {
    verdict: "NEEDS REFINEMENT",
    groundingScore: 6,
    feedback:
      "Somewhat high-level answer. Mention the exact data structures, failure modes, and trade-offs.",
    coachingTip:
      "Reference the concrete dependency or file path from your Code Proof anchor.",
    engineMode: "deterministic",
    fallbackReason: live.fallbackReason,
  };
}
