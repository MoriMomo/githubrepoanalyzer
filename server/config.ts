import type { PlanLimits, PlanTier } from "../app/types/index.js";

export const FREE_STARTER_CREDITS = 5;
export const FREE_MAX_PROJECTS = 3;
export const FREE_MAX_API_KEYS = 1;
export const PRO_MAX_API_KEYS = 5;
export const PRO_PRICE_MONTHLY_CENTS = 900;
export const PRO_PRICE_YEARLY_CENTS = 7900;
export const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 30; // 30 days

export interface ServerConfig {
  port: number;
  apiPort: number;
  dbPath: string;
  secret: string;
  appUrl: string;
  openaiApiKey?: string;
  geminiApiKey?: string;
  anthropicApiKey?: string;
  openrouterApiKey?: string;
  stripeSecretKey?: string;
  stripeProPriceId?: string;
  stripeWebhookSecret?: string;
  isProduction: boolean;
}

export function loadServerConfig(env: NodeJS.ProcessEnv = process.env): ServerConfig {
  return {
    port: Number(env.PORT || 3000),
    apiPort: Number(env.API_PORT || 3001),
    dbPath: env.PROOF_DB_PATH || "./data/proof.sqlite",
    secret: env.PROOF_SECRET || "proof-local-dev-secret-change-in-production-32b",
    appUrl: env.APP_URL || "http://localhost:5173",
    openaiApiKey: env.OPENAI_API_KEY?.trim() || undefined,
    geminiApiKey: env.GEMINI_API_KEY?.trim() || undefined,
    anthropicApiKey: env.ANTHROPIC_API_KEY?.trim() || undefined,
    openrouterApiKey: env.OPENROUTER_API_KEY?.trim() || undefined,
    stripeSecretKey: env.STRIPE_SECRET_KEY?.trim() || undefined,
    stripeProPriceId: env.STRIPE_PRO_PRICE_ID?.trim() || undefined,
    stripeWebhookSecret: env.STRIPE_WEBHOOK_SECRET?.trim() || undefined,
    isProduction: env.NODE_ENV === "production",
  };
}

export function getPlanLimits(plan: PlanTier): PlanLimits {
  if (plan === "pro") {
    return {
      maxProjects: null,
      maxApiKeys: PRO_MAX_API_KEYS,
      unlimitedSyntheses: true,
      privateRepos: true,
      latexExport: true,
    };
  }
  return {
    maxProjects: FREE_MAX_PROJECTS,
    maxApiKeys: FREE_MAX_API_KEYS,
    unlimitedSyntheses: false,
    privateRepos: false,
    latexExport: false,
  };
}
