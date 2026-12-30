import type {
  BulletCategory,
  SignalSet,
  Claim,
  TruthDrillQuestion,
  BulletDefense,
  Bullet,
  BulletAuditReport,
} from "@proofcheck/core";

export type {
  BulletCategory,
  SignalSet,
  Claim,
  TruthDrillQuestion,
  BulletDefense,
  Bullet,
  BulletAuditReport,
};

export type SessionPhase = "input" | "analysis" | "drill" | "output";

export interface ProjectSession {
  id: string;
  createdAt: number;
  updatedAt?: number;
  version?: number;
  sourceType: "paste" | "github" | "file";
  sourceRef: string;
  signals: SignalSet;
  claims: Claim[];
  drillQuestions?: TruthDrillQuestion[];
  drillAnswers?: Record<string, string>;
  bullets: Bullet[];
  phase: SessionPhase;
  modelUsed?: string;
}

export type PlanTier = "free" | "pro";

export interface PlanLimits {
  maxProjects: number | null;
  maxApiKeys: number;
  unlimitedSyntheses: boolean;
  privateRepos: boolean;
  latexExport: boolean;
}

export type LlmProvider = "openai" | "gemini" | "anthropic" | "openrouter";

export interface UserProfile {
  id: string;
  email: string;
  name: string;
  plan: PlanTier;
  credits: number;
  hasGithubToken: boolean;
  llmProvider?: LlmProvider | null;
  hasLlmApiKey: boolean;
  projectCount: number;
  limits: PlanLimits;
  createdAt: number;
}

export interface AiStatusResponse {
  configuredProviders: LlmProvider[];
  activeSource: "user_key" | "server_env" | "deterministic";
  defaultModel: string;
}

export interface AiTestResponse {
  ok: boolean;
  engineMode: LlmProvider | "deterministic";
  model: string;
  latencyMs: number;
  error?: string;
}

export interface UsageEventItem {
  id: string;
  action: string;
  creditsDelta: number;
  meta: Record<string, unknown> | null;
  createdAt: number;
}

export interface BillingEventItem {
  id: string;
  provider: string;
  eventType: string;
  externalId: string | null;
  amountCents: number;
  plan: string;
  status: string;
  createdAt: number;
}

export interface BillingStatusResponse {
  plan: PlanTier;
  credits: number;
  projectCount: number;
  limits: PlanLimits;
  stripeConfigured: boolean;
  billingHistory: BillingEventItem[];
  recentUsage: UsageEventItem[];
}

export interface ApiKeySummary {
  id: string;
  name: string;
  keyPrefix: string;
  lastUsedAt: number | null;
  createdAt: number;
}
