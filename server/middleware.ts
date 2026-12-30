import type { Context, Next } from "hono";
import { getCookie } from "hono/cookie";
import type { DatabaseSync } from "node:sqlite";
import type { LlmProvider, PlanTier } from "../app/types/index.js";
import type { ServerConfig } from "./config.js";
import { sha256 } from "./security.js";

export const SESSION_COOKIE_NAME = "proof_session";

export interface AuthUserRow {
  id: string;
  email: string;
  name: string;
  plan: PlanTier;
  credits: number;
  github_token_enc: string | null;
  llm_provider: LlmProvider | null;
  llm_api_key_enc: string | null;
  stripe_customer_id: string | null;
  stripe_subscription_id: string | null;
  created_at: number;
}

export interface AppEnv {
  Variables: {
    db: DatabaseSync;
    config: ServerConfig;
    user: AuthUserRow | null;
  };
}

export function attachSessionMiddleware(db: DatabaseSync, config: ServerConfig) {
  return async (c: Context<AppEnv>, next: Next) => {
    c.set("db", db);
    c.set("config", config);
    c.set("user", null);

    const token = getCookie(c, SESSION_COOKIE_NAME);
    if (token) {
      const tokenHash = sha256(token);
      const now = Date.now();
      const row = db
        .prepare(
          `SELECT u.id, u.email, u.name, u.plan, u.credits, u.github_token_enc,
                  u.llm_provider, u.llm_api_key_enc,
                  u.stripe_customer_id, u.stripe_subscription_id, u.created_at
           FROM auth_sessions s
           JOIN users u ON u.id = s.user_id
           WHERE s.token_hash = ? AND s.expires_at > ?`,
        )
        .get(tokenHash, now) as AuthUserRow | undefined;

      if (row) {
        c.set("user", row);
      }
    }

    await next();
  };
}

export async function requireAuth(c: Context<AppEnv>, next: Next) {
  if (!c.get("user")) {
    return c.json({ error: "Authentication required" }, 401);
  }
  await next();
}

export async function requireApiKey(c: Context<AppEnv>, next: Next) {
  const authHeader = c.req.header("authorization");
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return c.json({ error: "Missing Bearer API key" }, 401);
  }

  const rawKey = authHeader.slice(7).trim();
  if (!rawKey) {
    return c.json({ error: "Invalid API key" }, 401);
  }

  const db = c.get("db");
  const keyHash = sha256(rawKey);
  const row = db
    .prepare(
      `SELECT k.id AS key_id, u.id, u.email, u.name, u.plan, u.credits,
              u.github_token_enc, u.stripe_customer_id, u.stripe_subscription_id, u.created_at
       FROM api_keys k
       JOIN users u ON u.id = k.user_id
       WHERE k.key_hash = ?`,
    )
    .get(keyHash) as (AuthUserRow & { key_id: string }) | undefined;

  if (!row) {
    return c.json({ error: "Invalid or revoked API key" }, 401);
  }

  db.prepare("UPDATE api_keys SET last_used_at = ? WHERE id = ?").run(
    Date.now(),
    row.key_id,
  );
  c.set("user", row);
  await next();
}
