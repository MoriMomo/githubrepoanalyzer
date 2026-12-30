import crypto from "node:crypto";
import { Hono } from "hono";
import { deleteCookie, setCookie } from "hono/cookie";
import { z } from "zod";
import {
  FREE_STARTER_CREDITS,
  SESSION_TTL_MS,
} from "../config.js";
import {
  type AppEnv,
  type AuthUserRow,
  requireAuth,
  SESSION_COOKIE_NAME,
} from "../middleware.js";
import {
  encryptSecret,
  generateOpaqueToken,
  hashPassword,
  sha256,
  verifyPassword,
} from "../security.js";
import { toUserProfile } from "../userView.js";

const registerSchema = z.object({
  email: z.string().email().max(200),
  password: z.string().min(8).max(200),
  name: z.string().trim().min(1).max(100),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const settingsSchema = z.object({
  name: z.string().trim().min(1).max(100).optional(),
  githubToken: z.string().trim().min(10).max(300).optional(),
  clearGithubToken: z.boolean().optional(),
  llmProvider: z.enum(["openai", "gemini", "anthropic", "openrouter"]).optional(),
  llmApiKey: z.string().trim().min(8).max(400).optional(),
  clearLlmApiKey: z.boolean().optional(),
});

function createSessionCookie(
  c: import("hono").Context<AppEnv>,
  userId: string,
): void {
  const db = c.get("db");
  const config = c.get("config");
  const rawToken = generateOpaqueToken();
  const tokenHash = sha256(rawToken);
  const now = Date.now();
  const expiresAt = now + SESSION_TTL_MS;

  db.prepare(
    `INSERT INTO auth_sessions (id, user_id, token_hash, expires_at, created_at)
     VALUES (?, ?, ?, ?, ?)`,
  ).run(crypto.randomUUID(), userId, tokenHash, expiresAt, now);

  setCookie(c, SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: "Lax",
    secure: config.isProduction && config.appUrl.startsWith("https://"),
    path: "/",
    maxAge: Math.floor(SESSION_TTL_MS / 1000),
  });
}

export const authRoutes = new Hono<AppEnv>();

authRoutes.post("/register", async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    return c.json(
      { error: "Invalid registration input. Password must be at least 8 characters." },
      400,
    );
  }

  const db = c.get("db");
  const email = parsed.data.email.toLowerCase().trim();
  const existing = db
    .prepare("SELECT id FROM users WHERE email = ?")
    .get(email);
  if (existing) {
    return c.json({ error: "An account with this email already exists." }, 409);
  }

  const now = Date.now();
  const userId = crypto.randomUUID();
  const passwordHash = hashPassword(parsed.data.password);

  db.prepare(
    `INSERT INTO users (id, email, name, password_hash, plan, credits, created_at, updated_at)
     VALUES (?, ?, ?, ?, 'free', ?, ?, ?)`,
  ).run(
    userId,
    email,
    parsed.data.name,
    passwordHash,
    FREE_STARTER_CREDITS,
    now,
    now,
  );

  createSessionCookie(c, userId);

  const user = db
    .prepare(
      `SELECT id, email, name, plan, credits, github_token_enc,
              llm_provider, llm_api_key_enc,
              stripe_customer_id, stripe_subscription_id, created_at
       FROM users WHERE id = ?`,
    )
    .get(userId) as unknown as AuthUserRow;

  return c.json({ user: toUserProfile(db, user) }, 201);
});

authRoutes.post("/login", async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: "Valid email and password are required." }, 400);
  }

  const db = c.get("db");
  const email = parsed.data.email.toLowerCase().trim();
  const row = db
    .prepare(
      `SELECT id, email, name, password_hash, plan, credits, github_token_enc,
              llm_provider, llm_api_key_enc,
              stripe_customer_id, stripe_subscription_id, created_at
       FROM users WHERE email = ?`,
    )
    .get(email) as (AuthUserRow & { password_hash: string }) | undefined;

  if (!row || !verifyPassword(parsed.data.password, row.password_hash)) {
    return c.json({ error: "Invalid email or password." }, 401);
  }

  createSessionCookie(c, row.id);
  return c.json({ user: toUserProfile(db, row) });
});

authRoutes.post("/logout", (c) => {
  const db = c.get("db");
  const cookieHeader = c.req.header("cookie") || "";
  const match = cookieHeader.match(new RegExp(`${SESSION_COOKIE_NAME}=([^;]+)`));
  if (match?.[1]) {
    db.prepare("DELETE FROM auth_sessions WHERE token_hash = ?").run(
      sha256(decodeURIComponent(match[1])),
    );
  }
  deleteCookie(c, SESSION_COOKIE_NAME, { path: "/" });
  return c.json({ ok: true });
});

authRoutes.get("/me", (c) => {
  const user = c.get("user");
  if (!user) {
    return c.json({ user: null });
  }
  const db = c.get("db");
  return c.json({ user: toUserProfile(db, user) });
});

authRoutes.patch("/settings", requireAuth, async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = settingsSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: "Invalid settings payload." }, 400);
  }

  const db = c.get("db");
  const config = c.get("config");
  const user = c.get("user")!;
  const now = Date.now();

  const nextName = parsed.data.name ?? user.name;
  let nextTokenEnc = user.github_token_enc;
  let nextLlmProvider = parsed.data.llmProvider ?? user.llm_provider;
  let nextLlmKeyEnc = user.llm_api_key_enc;

  if (parsed.data.clearGithubToken) {
    nextTokenEnc = null;
  } else if (parsed.data.githubToken) {
    nextTokenEnc = encryptSecret(parsed.data.githubToken, config.secret);
  }

  if (parsed.data.clearLlmApiKey) {
    nextLlmProvider = null;
    nextLlmKeyEnc = null;
  } else if (parsed.data.llmApiKey) {
    nextLlmKeyEnc = encryptSecret(parsed.data.llmApiKey, config.secret);
    nextLlmProvider = parsed.data.llmProvider ?? user.llm_provider ?? "openai";
  }

  db.prepare(
    `UPDATE users SET name = ?, github_token_enc = ?, llm_provider = ?, llm_api_key_enc = ?, updated_at = ? WHERE id = ?`,
  ).run(nextName, nextTokenEnc, nextLlmProvider, nextLlmKeyEnc, now, user.id);

  const updated = db
    .prepare(
      `SELECT id, email, name, plan, credits, github_token_enc,
              llm_provider, llm_api_key_enc,
              stripe_customer_id, stripe_subscription_id, created_at
       FROM users WHERE id = ?`,
    )
    .get(user.id) as unknown as AuthUserRow;

  return c.json({ user: toUserProfile(db, updated) });
});
