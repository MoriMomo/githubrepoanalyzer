import crypto from "node:crypto";
import { Hono } from "hono";
import { z } from "zod";
import { FREE_MAX_API_KEYS, PRO_MAX_API_KEYS } from "../config.js";
import { type AppEnv, requireAuth } from "../middleware.js";
import { generateOpaqueToken, sha256 } from "../security.js";

const createKeySchema = z.object({
  name: z.string().trim().min(1).max(80).default("Default API Key"),
});

export const keyRoutes = new Hono<AppEnv>();

keyRoutes.use("*", requireAuth);

keyRoutes.get("/", (c) => {
  const db = c.get("db");
  const user = c.get("user")!;

  const keys = db
    .prepare(
      `SELECT id, name, key_prefix AS keyPrefix, last_used_at AS lastUsedAt, created_at AS createdAt
       FROM api_keys WHERE user_id = ? ORDER BY created_at DESC`,
    )
    .all(user.id);

  return c.json({ keys });
});

keyRoutes.post("/", async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const parsed = createKeySchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: "Provide a valid key name." }, 400);
  }

  const db = c.get("db");
  const user = c.get("user")!;
  const maxKeys = user.plan === "pro" ? PRO_MAX_API_KEYS : FREE_MAX_API_KEYS;

  const countRow = db
    .prepare("SELECT COUNT(*) AS cnt FROM api_keys WHERE user_id = ?")
    .get(user.id) as { cnt: number };

  if (Number(countRow.cnt) >= maxKeys) {
    return c.json(
      {
        error: `API key limit reached (${maxKeys} for ${user.plan} plan).`,
        code: "API_KEY_LIMIT_REACHED",
      },
      402,
    );
  }

  const rawKey = generateOpaqueToken("pk_live_");
  const keyPrefix = rawKey.slice(0, 14) + "...";
  const keyHash = sha256(rawKey);
  const id = crypto.randomUUID();
  const now = Date.now();

  db.prepare(
    `INSERT INTO api_keys (id, user_id, name, key_prefix, key_hash, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
  ).run(id, user.id, parsed.data.name, keyPrefix, keyHash, now);

  return c.json(
    {
      apiKey: rawKey,
      key: {
        id,
        name: parsed.data.name,
        keyPrefix,
        lastUsedAt: null,
        createdAt: now,
      },
    },
    201,
  );
});

keyRoutes.delete("/:id", (c) => {
  const db = c.get("db");
  const user = c.get("user")!;
  const id = c.req.param("id");

  db.prepare("DELETE FROM api_keys WHERE id = ? AND user_id = ?").run(id, user.id);
  return c.json({ ok: true });
});
