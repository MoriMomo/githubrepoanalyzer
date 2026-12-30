import crypto from "node:crypto";
import { Hono } from "hono";
import { z } from "zod";
import { MODEL } from "../../app/lib/prompts.js";
import type { Bullet, Claim, SignalSet } from "../../app/types/index.js";
import {
  resolveEffectiveConfig,
  runHotseat,
  runStage1,
  runStage2,
  testLlmConnection,
} from "../ai.js";
import type { AppEnv } from "../middleware.js";

const stage1Schema = z.object({
  signals: z.any(),
  model: z.string().optional(),
});

const stage2Schema = z.object({
  signals: z.any(),
  claims: z.array(z.any()),
  drillAnswers: z.record(z.string()).default({}),
  model: z.string().optional(),
});

const hotseatSchema = z.object({
  bullet: z.any(),
  candidateResponse: z.string().trim().min(1).max(3000),
  model: z.string().optional(),
});

export const aiRoutes = new Hono<AppEnv>();

aiRoutes.get("/status", (c) => {
  const config = c.get("config");
  const user = c.get("user");
  const resolved = resolveEffectiveConfig(config, user);
  return c.json({
    configuredProviders: resolved.configuredProviders,
    activeSource: resolved.activeSource,
    defaultModel: MODEL,
  });
});

aiRoutes.post("/test", async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const model = typeof body?.model === "string" ? body.model : undefined;
  const config = c.get("config");
  const user = c.get("user");
  const resolved = resolveEffectiveConfig(config, user);
  const result = await testLlmConnection(model, resolved.effectiveConfig);
  return c.json(result);
});

aiRoutes.post("/stage1", async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = stage1Schema.safeParse(body);
  if (!parsed.success || !parsed.data.signals) {
    return c.json({ error: "Invalid signals payload" }, 400);
  }

  const config = c.get("config");
  const db = c.get("db");
  const user = c.get("user");
  const resolved = resolveEffectiveConfig(config, user);

  const result = await runStage1(
    parsed.data.signals as SignalSet,
    parsed.data.model,
    resolved.effectiveConfig,
  );

  if (user) {
    db.prepare(
      `INSERT INTO usage_events (id, user_id, action, credits_delta, meta_json, created_at)
       VALUES (?, ?, 'stage1_analyze', 0, ?, ?)`,
    ).run(
      crypto.randomUUID(),
      user.id,
      JSON.stringify({ engineMode: result.engineMode, model: result.modelUsed }),
      Date.now(),
    );
  }

  return c.json(result);
});

aiRoutes.post("/stage2", async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = stage2Schema.safeParse(body);
  if (!parsed.success || !parsed.data.signals) {
    return c.json({ error: "Invalid synthesis payload" }, 400);
  }

  const db = c.get("db");
  const config = c.get("config");
  const user = c.get("user");
  const resolved = resolveEffectiveConfig(config, user);

  if (user && user.plan === "free" && user.credits <= 0) {
    return c.json(
      {
        error: "Out of synthesis credits. Upgrade to Pro for unlimited syntheses.",
        code: "INSUFFICIENT_CREDITS",
      },
      402,
    );
  }

  const result = await runStage2(
    parsed.data.signals as SignalSet,
    parsed.data.claims as Claim[],
    parsed.data.drillAnswers,
    parsed.data.model,
    resolved.effectiveConfig,
  );

  let remainingCredits: number | null = user ? user.credits : null;

  if (user) {
    const delta = user.plan === "free" ? -1 : 0;
    if (delta !== 0) {
      db.prepare(
        `UPDATE users SET credits = MAX(0, credits - 1), updated_at = ? WHERE id = ? AND credits > 0`,
      ).run(Date.now(), user.id);
      const updated = db
        .prepare("SELECT credits FROM users WHERE id = ?")
        .get(user.id) as { credits: number };
      remainingCredits = updated.credits;
    }

    db.prepare(
      `INSERT INTO usage_events (id, user_id, action, credits_delta, meta_json, created_at)
       VALUES (?, ?, 'stage2_synthesize', ?, ?, ?)`,
    ).run(
      crypto.randomUUID(),
      user.id,
      delta,
      JSON.stringify({
        engineMode: result.engineMode,
        model: result.modelUsed,
        bulletCount: result.bullets.length,
      }),
      Date.now(),
    );
  }

  return c.json({
    ...result,
    remainingCredits,
  });
});

aiRoutes.post("/hotseat", async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = hotseatSchema.safeParse(body);
  if (!parsed.success || !parsed.data.bullet) {
    return c.json({ error: "Invalid hotseat payload" }, 400);
  }

  const db = c.get("db");
  const config = c.get("config");
  const user = c.get("user");
  const resolved = resolveEffectiveConfig(config, user);

  const evaluation = await runHotseat(
    parsed.data.bullet as Bullet,
    parsed.data.candidateResponse,
    parsed.data.model,
    resolved.effectiveConfig,
  );

  if (user) {
    db.prepare(
      `INSERT INTO usage_events (id, user_id, action, credits_delta, meta_json, created_at)
       VALUES (?, ?, 'hotseat_eval', 0, ?, ?)`,
    ).run(
      crypto.randomUUID(),
      user.id,
      JSON.stringify({ verdict: evaluation.verdict, score: evaluation.groundingScore }),
      Date.now(),
    );
  }

  return c.json(evaluation);
});
