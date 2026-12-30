import crypto from "node:crypto";
import { Hono } from "hono";
import { z } from "zod";
import { auditBulletRisk, enforceGrounding, parseSource } from "@proofcheck/core";
import { type AppEnv, requireApiKey } from "../middleware.js";

const lintSchema = z.object({
  bullet: z.string().trim().min(1).max(1000),
  corpus: z.string().max(20000).default(""),
});

const parseSchema = z.object({
  source: z.string().min(1).max(50000),
});

export const v1Routes = new Hono<AppEnv>();

v1Routes.use("*", requireApiKey);

v1Routes.post("/lint", async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = lintSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: "Provide a non-empty `bullet` string." }, 400);
  }

  const db = c.get("db");
  const user = c.get("user")!;

  const audit = auditBulletRisk(parsed.data.bullet, parsed.data.corpus);
  const [sanitized] = enforceGrounding(
    [
      {
        category: "systems",
        text: parsed.data.bullet,
        grounding: [],
        defense: { question: "", script: "" },
        flags: [],
      },
    ],
    parsed.data.corpus,
  );

  db.prepare(
    `INSERT INTO usage_events (id, user_id, action, credits_delta, meta_json, created_at)
     VALUES (?, ?, 'api_v1_lint', 0, ?, ?)`,
  ).run(
    crypto.randomUUID(),
    user.id,
    JSON.stringify({ riskLevel: audit.riskLevel }),
    Date.now(),
  );

  return c.json({
    audit,
    sanitizedText: sanitized.text,
    flags: sanitized.flags,
  });
});

v1Routes.post("/parse", async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = parseSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: "Provide a non-empty `source` string." }, 400);
  }

  const signals = parseSource(parsed.data.source);
  return c.json({ signals });
});
