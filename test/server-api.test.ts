import crypto from "node:crypto";
import { describe, expect, it } from "vitest";
import { parseSource } from "@proofcheck/core";
import { createApp } from "../server/app.js";
import { loadServerConfig } from "../server/config.js";
import { createDatabase } from "../server/db.js";

function makeTestApp(overrides: Partial<ReturnType<typeof loadServerConfig>> = {}) {
  const db = createDatabase(":memory:");
  const config = {
    ...loadServerConfig({}),
    dbPath: ":memory:",
    secret: "test-secret-key-32-bytes-minimum!!",
    stripeWebhookSecret: "whsec_test_secret_123",
    ...overrides,
  };
  const { app } = createApp({ db, config, serveStaticClient: false });
  return { app, db, config };
}

function extractCookie(res: Response): string {
  const raw = res.headers.get("set-cookie") || "";
  return raw.split(";")[0];
}

function signStripeWebhook(payload: string, secret: string): string {
  const ts = Math.floor(Date.now() / 1000);
  const sig = crypto
    .createHmac("sha256", secret)
    .update(`${ts}.${payload}`, "utf8")
    .digest("hex");
  return `t=${ts},v1=${sig}`;
}

describe("Full-Stack Proof Mini-SaaS API (server/app.ts)", () => {
  it("reports health status", async () => {
    const { app } = makeTestApp();
    const res = await app.request("/api/health");
    expect(res.status).toBe(200);
    const json = (await res.json()) as { ok: boolean; aiProvider: string };
    expect(json.ok).toBe(true);
    expect(json.aiProvider).toBe("deterministic");
  });

  it("handles full auth lifecycle, duplicate check, and encrypted GitHub PAT settings", async () => {
    const { app, db } = makeTestApp();

    // Register
    const regRes = await app.request("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Alex",
        email: "alex@example.com",
        password: "password123",
      }),
    });
    expect(regRes.status).toBe(201);
    const cookie = extractCookie(regRes);
    expect(cookie).toContain("proof_session=");

    // Duplicate email -> 409
    const dupRes = await app.request("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Alex 2",
        email: "alex@example.com",
        password: "password123",
      }),
    });
    expect(dupRes.status).toBe(409);

    // /me with cookie
    const meRes = await app.request("/api/auth/me", {
      headers: { Cookie: cookie },
    });
    const meJson = (await meRes.json()) as { user: { email: string; credits: number; plan: string } };
    expect(meJson.user.email).toBe("alex@example.com");
    expect(meJson.user.credits).toBe(5);
    expect(meJson.user.plan).toBe("free");

    // Save encrypted GitHub PAT
    const patRes = await app.request("/api/auth/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ githubToken: "ghp_secret_token_12345" }),
    });
    expect(patRes.status).toBe(200);
    const patJson = (await patRes.json()) as { user: { hasGithubToken: boolean } };
    expect(patJson.user.hasGithubToken).toBe(true);

    // Verify stored token is encrypted (not plaintext)
    const row = db
      .prepare("SELECT github_token_enc FROM users WHERE email = ?")
      .get("alex@example.com") as { github_token_enc: string };
    expect(row.github_token_enc).not.toContain("ghp_secret_token_12345");

    // Logout + invalid login
    await app.request("/api/auth/logout", {
      method: "POST",
      headers: { Cookie: cookie },
    });
    const badLogin = await app.request("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "alex@example.com", password: "wrongpass" }),
    });
    expect(badLogin.status).toBe(401);
  });

  it("enforces project user isolation, Free 3-project limit, AI credit metering, and Sandbox Pro upgrade", async () => {
    const { app } = makeTestApp();

    const regA = await app.request("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "User A",
        email: "a@example.com",
        password: "password123",
      }),
    });
    const cookieA = extractCookie(regA);

    const regB = await app.request("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "User B",
        email: "b@example.com",
        password: "password123",
      }),
    });
    const cookieB = extractCookie(regB);

    const sampleSignals = parseSource("# Demo\nBuilt with Express and Redis.");
    const makeProjectPayload = (id: string) => ({
      id,
      createdAt: Date.now(),
      sourceType: "paste",
      sourceRef: `Proj ${id}`,
      signals: sampleSignals,
      claims: [],
      bullets: [],
      phase: "input",
    });

    // Save 3 projects for User A
    for (const id of ["p1", "p2", "p3"]) {
      const res = await app.request(`/api/projects/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", Cookie: cookieA },
        body: JSON.stringify(makeProjectPayload(id)),
      });
      expect(res.status).toBe(200);
    }

    // 4th project on Free -> 402
    const p4Res = await app.request("/api/projects/p4", {
      method: "PUT",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify(makeProjectPayload("p4")),
    });
    expect(p4Res.status).toBe(402);

    // User B cannot read User A's project
    const isoRes = await app.request("/api/projects/p1", {
      headers: { Cookie: cookieB },
    });
    expect(isoRes.status).toBe(404);

    // Stage 1 + Stage 2 deducts 1 credit (5 -> 4)
    const s1 = await app.request("/api/ai/stage1", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify({ signals: sampleSignals }),
    });
    expect(s1.status).toBe(200);
    const s1Json = (await s1.json()) as { claims: unknown[] };

    const s2 = await app.request("/api/ai/stage2", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify({
        signals: sampleSignals,
        claims: s1Json.claims,
        drillAnswers: { c1: "[A] Cache-aside" },
      }),
    });
    expect(s2.status).toBe(200);
    const s2Json = (await s2.json()) as { remainingCredits: number; bullets: unknown[] };
    expect(s2Json.remainingCredits).toBe(4);
    expect(s2Json.bullets.length).toBeGreaterThan(0);

    // Upgrade via Sandbox Checkout -> Pro allows 4th project
    const upRes = await app.request("/api/billing/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify({ interval: "monthly" }),
    });
    expect(upRes.status).toBe(200);
    const upJson = (await upRes.json()) as { mode: string; user: { plan: string } };
    expect(upJson.mode).toBe("sandbox");
    expect(upJson.user.plan).toBe("pro");

    const p4ProRes = await app.request("/api/projects/p4", {
      method: "PUT",
      headers: { "Content-Type": "application/json", Cookie: cookieA },
      body: JSON.stringify(makeProjectPayload("p4")),
    });
    expect(p4ProRes.status).toBe(200);
  });

  it("verifies Stripe webhook HMAC signatures and issues/revokes Developer API keys", async () => {
    const { app, config } = makeTestApp();

    const reg = await app.request("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Dev",
        email: "dev@example.com",
        password: "password123",
      }),
    });
    const regJson = (await reg.json()) as { user: { id: string } };
    const cookie = extractCookie(reg);

    // Tampered webhook signature -> 400
    const webhookPayload = JSON.stringify({
      id: "evt_test_1",
      type: "checkout.session.completed",
      data: {
        object: {
          client_reference_id: regJson.user.id,
          customer: "cus_123",
          subscription: "sub_123",
          amount_total: 900,
          metadata: { userId: regJson.user.id },
        },
      },
    });

    const badWebhook = await app.request("/api/billing/webhook", {
      method: "POST",
      headers: { "stripe-signature": "t=123,v1=deadbeef" },
      body: webhookPayload,
    });
    expect(badWebhook.status).toBe(400);

    // Valid webhook signature -> upgrades user to Pro
    const sig = signStripeWebhook(webhookPayload, config.stripeWebhookSecret!);
    const goodWebhook = await app.request("/api/billing/webhook", {
      method: "POST",
      headers: { "stripe-signature": sig },
      body: webhookPayload,
    });
    expect(goodWebhook.status).toBe(200);

    const meAfter = await app.request("/api/auth/me", {
      headers: { Cookie: cookie },
    });
    const meJson = (await meAfter.json()) as { user: { plan: string } };
    expect(meJson.user.plan).toBe("pro");

    // Create API key and call /api/v1/lint
    const keyRes = await app.request("/api/keys", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ name: "CI Key" }),
    });
    expect(keyRes.status).toBe(201);
    const keyJson = (await keyRes.json()) as { apiKey: string; key: { id: string } };
    expect(keyJson.apiKey.startsWith("pk_live_")).toBe(true);

    const lintRes = await app.request("/api/v1/lint", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${keyJson.apiKey}`,
      },
      body: JSON.stringify({
        bullet: "Spearheaded Redis cache improving speed by 50%",
        corpus: "Express and Redis",
      }),
    });
    expect(lintRes.status).toBe(200);
    const lintJson = (await lintRes.json()) as {
      audit: { riskLevel: string; ungroundedHits: string[] };
    };
    expect(lintJson.audit.riskLevel).toBe("CRITICAL");
    expect(lintJson.audit.ungroundedHits).toContain("50%");

    // Revoke key -> 401
    await app.request(`/api/keys/${keyJson.key.id}`, {
      method: "DELETE",
      headers: { Cookie: cookie },
    });
    const revokedLint = await app.request("/api/v1/lint", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${keyJson.apiKey}`,
      },
      body: JSON.stringify({ bullet: "Built Express API" }),
    });
    expect(revokedLint.status).toBe(401);
  });
});
