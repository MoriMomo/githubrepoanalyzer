import type {
  AiStatusResponse,
  AiTestResponse,
  ApiKeySummary,
  BillingStatusResponse,
  Bullet,
  Claim,
  LlmProvider,
  ProjectSession,
  SignalSet,
  TruthDrillQuestion,
  UserProfile,
} from "~/types";
import type { GitHubIngestResult } from "~/lib/github";

export class ApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const res = await fetch(path, {
    ...init,
    headers,
    credentials: "include",
  });

  const data = (await res.json().catch(() => ({}))) as {
    error?: string;
    code?: string;
  };

  if (!res.ok) {
    throw new ApiError(
      data.error || `Request failed (${res.status})`,
      res.status,
      data.code,
    );
  }

  return data as T;
}

export const api = {
  // Auth
  me: () => request<{ user: UserProfile | null }>("/api/auth/me"),
  login: (payload: { email: string; password: string }) =>
    request<{ user: UserProfile }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  register: (payload: { name: string; email: string; password: string }) =>
    request<{ user: UserProfile }>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  logout: () =>
    request<{ ok: boolean }>("/api/auth/logout", { method: "POST" }),
  updateSettings: (payload: {
    name?: string;
    githubToken?: string;
    clearGithubToken?: boolean;
    llmProvider?: LlmProvider;
    llmApiKey?: string;
    clearLlmApiKey?: boolean;
  }) =>
    request<{ user: UserProfile }>("/api/auth/settings", {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  // Projects
  listProjects: () =>
    request<{ sessions: ProjectSession[] }>("/api/projects"),
  getProject: (id: string) =>
    request<{ session: ProjectSession }>(`/api/projects/${encodeURIComponent(id)}`),
  saveProject: (session: ProjectSession) =>
    request<{ session: ProjectSession }>(
      `/api/projects/${encodeURIComponent(session.id)}`,
      {
        method: "PUT",
        body: JSON.stringify(session),
      },
    ),
  syncProjects: (sessions: ProjectSession[]) =>
    request<{ synced: number; skippedLimit: number }>("/api/projects/sync", {
      method: "POST",
      body: JSON.stringify({ sessions }),
    }),
  deleteProject: (id: string) =>
    request<{ ok: boolean }>(`/api/projects/${encodeURIComponent(id)}`, {
      method: "DELETE",
    }),
  wipeProjects: () =>
    request<{ deleted: number }>("/api/projects", { method: "DELETE" }),

  // GitHub
  ingestGitHub: (url: string, token?: string) =>
    request<GitHubIngestResult & { signals: SignalSet; usedToken: boolean }>(
      "/api/github/ingest",
      {
        method: "POST",
        body: JSON.stringify({ url, token }),
      },
    ),

  // AI Pipeline
  getAiStatus: () => request<AiStatusResponse>("/api/ai/status"),
  testAiConnection: (model?: string) =>
    request<AiTestResponse>("/api/ai/test", {
      method: "POST",
      body: JSON.stringify({ model }),
    }),
  aiStage1: (signals: SignalSet, model?: string) =>
    request<{
      claims: Claim[];
      questions: TruthDrillQuestion[];
      engineMode: string;
      modelUsed: string;
      fallbackReason?: string;
    }>("/api/ai/stage1", {
      method: "POST",
      body: JSON.stringify({ signals, model }),
    }),
  aiStage2: (
    signals: SignalSet,
    claims: Claim[],
    drillAnswers: Record<string, string>,
    model?: string,
  ) =>
    request<{
      bullets: Bullet[];
      engineMode: string;
      modelUsed: string;
      remainingCredits: number | null;
      fallbackReason?: string;
    }>("/api/ai/stage2", {
      method: "POST",
      body: JSON.stringify({ signals, claims, drillAnswers, model }),
    }),
  aiHotseat: (bullet: Bullet, candidateResponse: string, model?: string) =>
    request<{
      verdict: "DEFENSIBLE" | "NEEDS REFINEMENT" | "FABRICATION RISK";
      groundingScore: number;
      feedback: string;
      coachingTip: string;
      engineMode: string;
      fallbackReason?: string;
    }>("/api/ai/hotseat", {
      method: "POST",
      body: JSON.stringify({ bullet, candidateResponse, model }),
    }),

  // Billing
  getBillingStatus: () => request<BillingStatusResponse>("/api/billing/status"),
  checkout: (interval: "monthly" | "yearly") =>
    request<{
      mode: "stripe" | "sandbox";
      url?: string;
      upgraded?: boolean;
      user?: UserProfile;
    }>("/api/billing/checkout", {
      method: "POST",
      body: JSON.stringify({ interval }),
    }),
  downgrade: () =>
    request<{ user: UserProfile }>("/api/billing/downgrade", {
      method: "POST",
    }),

  // API Keys
  listApiKeys: () => request<{ keys: ApiKeySummary[] }>("/api/keys"),
  createApiKey: (name: string) =>
    request<{ apiKey: string; key: ApiKeySummary }>("/api/keys", {
      method: "POST",
      body: JSON.stringify({ name }),
    }),
  deleteApiKey: (id: string) =>
    request<{ ok: boolean }>(`/api/keys/${encodeURIComponent(id)}`, {
      method: "DELETE",
    }),
};
