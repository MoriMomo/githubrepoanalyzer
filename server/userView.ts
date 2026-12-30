import type { DatabaseSync } from "node:sqlite";
import type { UserProfile } from "../app/types/index.js";
import { getPlanLimits } from "./config.js";
import type { AuthUserRow } from "./middleware.js";

export function toUserProfile(db: DatabaseSync, user: AuthUserRow): UserProfile {
  const countRow = db
    .prepare("SELECT COUNT(*) AS cnt FROM projects WHERE user_id = ?")
    .get(user.id) as { cnt: number } | undefined;

  return {
    id: user.id,
    email: user.email,
    name: user.name,
    plan: user.plan,
    credits: user.credits,
    hasGithubToken: Boolean(user.github_token_enc),
    llmProvider: user.llm_provider ?? null,
    hasLlmApiKey: Boolean(user.llm_api_key_enc),
    projectCount: Number(countRow?.cnt ?? 0),
    limits: getPlanLimits(user.plan),
    createdAt: user.created_at,
  };
}
