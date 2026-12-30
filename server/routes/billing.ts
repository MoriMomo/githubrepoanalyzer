import crypto from "node:crypto";
import { Hono } from "hono";
import { z } from "zod";
import {
  FREE_STARTER_CREDITS,
  getPlanLimits,
  PRO_PRICE_MONTHLY_CENTS,
  PRO_PRICE_YEARLY_CENTS,
} from "../config.js";
import { type AppEnv, type AuthUserRow, requireAuth } from "../middleware.js";
import { verifyStripeSignature } from "../security.js";
import { toUserProfile } from "../userView.js";

const checkoutSchema = z.object({
  interval: z.enum(["monthly", "yearly"]).default("monthly"),
});

export const billingRoutes = new Hono<AppEnv>();

billingRoutes.get("/plans", (c) => {
  const config = c.get("config");
  const stripeConfigured = Boolean(
    config.stripeSecretKey && config.stripeProPriceId,
  );

  return c.json({
    stripeConfigured,
    plans: [
      {
        id: "oss",
        name: "Open-Source Core",
        priceMonthlyCents: 0,
        badge: "MIT License",
        features: [
          "Deterministic AST & manifest parser",
          "Anti-fabrication bullet linter CLI",
          "Local directory & public GitHub scanner",
          "Programmatic npm package (@proofcheck/core)",
        ],
      },
      {
        id: "free",
        name: "Starter Cloud",
        priceMonthlyCents: 0,
        badge: "Free Tier",
        features: [
          "5 AI-assisted bullet syntheses",
          "Up to 3 cloud-synced projects",
          "Public GitHub repo ingestion",
          "Markdown, Plain Text & JSON exports",
          "1 Developer API key (/api/v1/lint)",
        ],
      },
      {
        id: "pro",
        name: "Pro",
        priceMonthlyCents: PRO_PRICE_MONTHLY_CENTS,
        priceYearlyCents: PRO_PRICE_YEARLY_CENTS,
        badge: "Full SaaS",
        features: [
          "Unlimited AI syntheses & Truth Drills",
          "Unlimited cloud-synced projects",
          "Encrypted GitHub PAT for private repos",
          "Overleaf LaTeX (.tex) export",
          "Senior Interviewer Hotseat simulator",
          "Up to 5 Developer API keys",
        ],
      },
    ],
  });
});

billingRoutes.get("/status", requireAuth, (c) => {
  const db = c.get("db");
  const config = c.get("config");
  const user = c.get("user")!;

  const countRow = db
    .prepare("SELECT COUNT(*) AS cnt FROM projects WHERE user_id = ?")
    .get(user.id) as { cnt: number };

  const billingHistory = db
    .prepare(
      `SELECT id, provider, event_type AS eventType, external_id AS externalId,
              amount_cents AS amountCents, plan, status, created_at AS createdAt
       FROM billing_events WHERE user_id = ? ORDER BY created_at DESC LIMIT 20`,
    )
    .all(user.id);

  const rawUsage = db
    .prepare(
      `SELECT id, action, credits_delta AS creditsDelta, meta_json, created_at AS createdAt
       FROM usage_events WHERE user_id = ? ORDER BY created_at DESC LIMIT 20`,
    )
    .all(user.id) as Array<{
    id: string;
    action: string;
    creditsDelta: number;
    meta_json: string | null;
    createdAt: number;
  }>;

  const recentUsage = rawUsage.map((row) => ({
    id: row.id,
    action: row.action,
    creditsDelta: row.creditsDelta,
    meta: row.meta_json ? (JSON.parse(row.meta_json) as Record<string, unknown>) : null,
    createdAt: row.createdAt,
  }));

  return c.json({
    plan: user.plan,
    credits: user.credits,
    projectCount: Number(countRow.cnt),
    limits: getPlanLimits(user.plan),
    stripeConfigured: Boolean(config.stripeSecretKey && config.stripeProPriceId),
    billingHistory,
    recentUsage,
  });
});

billingRoutes.post("/checkout", requireAuth, async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const parsed = checkoutSchema.safeParse(body);
  const interval = parsed.success ? parsed.data.interval : "monthly";

  const db = c.get("db");
  const config = c.get("config");
  const user = c.get("user")!;

  if (config.stripeSecretKey && config.stripeProPriceId) {
    const params = new URLSearchParams({
      mode: "subscription",
      "line_items[0][price]": config.stripeProPriceId,
      "line_items[0][quantity]": "1",
      success_url: `${config.appUrl}/settings?checkout=success`,
      cancel_url: `${config.appUrl}/pricing?checkout=cancelled`,
      client_reference_id: user.id,
      customer_email: user.email,
      "metadata[userId]": user.id,
      "metadata[interval]": interval,
    });

    const stripeRes = await fetch("https://api.stripe.com/v1/checkout/sessions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.stripeSecretKey}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: params.toString(),
    });

    if (!stripeRes.ok) {
      const errText = await stripeRes.text();
      return c.json({ error: `Stripe Checkout failed: ${errText}` }, 502);
    }

    const session = (await stripeRes.json()) as { id: string; url: string };
    return c.json({ mode: "stripe", url: session.url, sessionId: session.id });
  }

  // Local Sandbox Checkout fallback when Stripe keys are not configured
  const now = Date.now();
  const amountCents =
    interval === "yearly" ? PRO_PRICE_YEARLY_CENTS : PRO_PRICE_MONTHLY_CENTS;

  db.prepare(
    `UPDATE users SET plan = 'pro', credits = 9999, updated_at = ? WHERE id = ?`,
  ).run(now, user.id);

  db.prepare(
    `INSERT INTO billing_events (id, user_id, provider, event_type, external_id, amount_cents, plan, status, created_at)
     VALUES (?, ?, 'demo_checkout', ?, ?, ?, 'pro', 'completed', ?)`,
  ).run(
    crypto.randomUUID(),
    user.id,
    `checkout.sandbox.${interval}`,
    `sandbox_${crypto.randomUUID()}`,
    amountCents,
    now,
  );

  const updated = db
    .prepare(
      `SELECT id, email, name, plan, credits, github_token_enc,
              stripe_customer_id, stripe_subscription_id, created_at
       FROM users WHERE id = ?`,
    )
    .get(user.id) as unknown as AuthUserRow;

  return c.json({
    mode: "sandbox",
    upgraded: true,
    user: toUserProfile(db, updated),
  });
});

billingRoutes.post("/downgrade", requireAuth, (c) => {
  const db = c.get("db");
  const user = c.get("user")!;
  const now = Date.now();

  const nextCredits = Math.min(user.credits, FREE_STARTER_CREDITS);
  db.prepare(
    `UPDATE users SET plan = 'free', credits = ?, updated_at = ? WHERE id = ?`,
  ).run(nextCredits, now, user.id);

  db.prepare(
    `INSERT INTO billing_events (id, user_id, provider, event_type, external_id, amount_cents, plan, status, created_at)
     VALUES (?, ?, 'self_serve', 'subscription.cancelled', ?, 0, 'free', 'completed', ?)`,
  ).run(crypto.randomUUID(), user.id, `downgrade_${crypto.randomUUID()}`, now);

  const updated = db
    .prepare(
      `SELECT id, email, name, plan, credits, github_token_enc,
              stripe_customer_id, stripe_subscription_id, created_at
       FROM users WHERE id = ?`,
    )
    .get(user.id) as unknown as AuthUserRow;

  return c.json({ user: toUserProfile(db, updated) });
});

billingRoutes.post("/webhook", async (c) => {
  const db = c.get("db");
  const config = c.get("config");
  const rawBody = await c.req.text();
  const sig = c.req.header("stripe-signature");

  if (config.stripeWebhookSecret) {
    const valid = verifyStripeSignature(rawBody, sig, config.stripeWebhookSecret);
    if (!valid) {
      return c.json({ error: "Invalid Stripe signature" }, 400);
    }
  }

  let event: {
    id?: string;
    type?: string;
    data?: {
      object?: {
        id?: string;
        client_reference_id?: string;
        customer?: string;
        subscription?: string;
        amount_total?: number;
        metadata?: { userId?: string };
      };
    };
  };

  try {
    event = JSON.parse(rawBody);
  } catch {
    return c.json({ error: "Invalid JSON webhook payload" }, 400);
  }

  if (!event.id || !event.type) {
    return c.json({ error: "Missing event id or type" }, 400);
  }

  // Idempotency guard
  const alreadyProcessed = db
    .prepare("SELECT id FROM billing_events WHERE external_id = ?")
    .get(event.id);
  if (alreadyProcessed) {
    return c.json({ received: true, duplicate: true });
  }

  const obj = event.data?.object;
  const userId = obj?.metadata?.userId || obj?.client_reference_id;
  const now = Date.now();

  if (event.type === "checkout.session.completed" && userId) {
    const userExists = db
      .prepare("SELECT id FROM users WHERE id = ?")
      .get(userId);
    if (userExists) {
      db.prepare(
        `UPDATE users
         SET plan = 'pro',
             credits = 9999,
             stripe_customer_id = COALESCE(?, stripe_customer_id),
             stripe_subscription_id = COALESCE(?, stripe_subscription_id),
             updated_at = ?
         WHERE id = ?`,
      ).run(obj?.customer ?? null, obj?.subscription ?? null, now, userId);

      db.prepare(
        `INSERT INTO billing_events (id, user_id, provider, event_type, external_id, amount_cents, plan, status, created_at)
         VALUES (?, ?, 'stripe', ?, ?, ?, 'pro', 'completed', ?)`,
      ).run(
        crypto.randomUUID(),
        userId,
        event.type,
        event.id,
        obj?.amount_total ?? PRO_PRICE_MONTHLY_CENTS,
        now,
      );
    }
  } else if (event.type === "customer.subscription.deleted") {
    const subId = obj?.subscription || obj?.id;
    const targetUser = subId
      ? (db
          .prepare("SELECT id FROM users WHERE stripe_subscription_id = ?")
          .get(subId) as { id: string } | undefined)
      : undefined;
    const resolvedUserId = targetUser?.id || userId;

    if (resolvedUserId) {
      db.prepare(
        `UPDATE users SET plan = 'free', credits = ?, updated_at = ? WHERE id = ?`,
      ).run(FREE_STARTER_CREDITS, now, resolvedUserId);

      db.prepare(
        `INSERT INTO billing_events (id, user_id, provider, event_type, external_id, amount_cents, plan, status, created_at)
         VALUES (?, ?, 'stripe', ?, ?, 0, 'free', 'completed', ?)`,
      ).run(crypto.randomUUID(), resolvedUserId, event.type, event.id, now);
    }
  }

  return c.json({ received: true });
});
