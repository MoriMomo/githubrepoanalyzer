import { Hono } from "hono";
import { z } from "zod";
import type { ProjectSession } from "../../app/types/index.js";
import { FREE_MAX_PROJECTS } from "../config.js";
import { type AppEnv, requireAuth } from "../middleware.js";

const projectSchema = z.object({
  id: z.string().min(1).max(128),
  createdAt: z.number(),
  updatedAt: z.number().optional(),
  version: z.number().optional(),
  sourceType: z.enum(["paste", "github", "file"]),
  sourceRef: z.string().max(500),
  signals: z.any(),
  claims: z.array(z.any()),
  drillQuestions: z.array(z.any()).optional(),
  drillAnswers: z.record(z.string()).optional(),
  bullets: z.array(z.any()),
  phase: z.enum(["input", "analysis", "drill", "output"]),
  modelUsed: z.string().optional(),
});

const syncSchema = z.object({
  sessions: z.array(projectSchema).max(50),
});

export const projectRoutes = new Hono<AppEnv>();

projectRoutes.use("*", requireAuth);

projectRoutes.get("/", (c) => {
  const db = c.get("db");
  const user = c.get("user")!;

  const rows = db
    .prepare(
      `SELECT data_json FROM projects WHERE user_id = ? ORDER BY updated_at DESC`,
    )
    .all(user.id) as Array<{ data_json: string }>;

  const sessions = rows
    .map((r) => {
      try {
        return JSON.parse(r.data_json) as ProjectSession;
      } catch {
        return null;
      }
    })
    .filter((s): s is ProjectSession => Boolean(s));

  return c.json({ sessions });
});

projectRoutes.get("/:id", (c) => {
  const db = c.get("db");
  const user = c.get("user")!;
  const id = c.req.param("id");

  const row = db
    .prepare("SELECT data_json FROM projects WHERE id = ? AND user_id = ?")
    .get(id, user.id) as { data_json: string } | undefined;

  if (!row) {
    return c.json({ error: "Project not found" }, 404);
  }

  return c.json({ session: JSON.parse(row.data_json) as ProjectSession });
});

projectRoutes.put("/:id", async (c) => {
  const db = c.get("db");
  const user = c.get("user")!;
  const id = c.req.param("id");

  const body = await c.req.json().catch(() => null);
  const parsed = projectSchema.safeParse({ ...body, id });
  if (!parsed.success) {
    return c.json({ error: "Invalid project payload" }, 400);
  }

  const existing = db
    .prepare("SELECT version FROM projects WHERE id = ? AND user_id = ?")
    .get(id, user.id) as { version: number } | undefined;

  if (!existing && user.plan === "free") {
    const countRow = db
      .prepare("SELECT COUNT(*) AS cnt FROM projects WHERE user_id = ?")
      .get(user.id) as { cnt: number };
    if (Number(countRow.cnt) >= FREE_MAX_PROJECTS) {
      return c.json(
        {
          error: `Free plan limit reached (${FREE_MAX_PROJECTS} saved projects). Upgrade to Pro for unlimited projects.`,
          code: "PROJECT_LIMIT_REACHED",
        },
        402,
      );
    }
  }

  const now = Date.now();
  const nextVersion = existing
    ? Math.max(Number(existing.version) + 1, parsed.data.version ?? 1)
    : (parsed.data.version ?? 1);

  const sessionToStore: ProjectSession = {
    ...(parsed.data as ProjectSession),
    id,
    updatedAt: now,
    version: nextVersion,
  };

  db.prepare(
    `INSERT INTO projects (id, user_id, source_type, source_ref, phase, model_used, data_json, version, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id, user_id) DO UPDATE SET
       source_type = excluded.source_type,
       source_ref = excluded.source_ref,
       phase = excluded.phase,
       model_used = excluded.model_used,
       data_json = excluded.data_json,
       version = excluded.version,
       updated_at = excluded.updated_at`,
  ).run(
    id,
    user.id,
    sessionToStore.sourceType,
    sessionToStore.sourceRef,
    sessionToStore.phase,
    sessionToStore.modelUsed ?? null,
    JSON.stringify(sessionToStore),
    nextVersion,
    sessionToStore.createdAt,
    now,
  );

  return c.json({ session: sessionToStore });
});

projectRoutes.post("/sync", async (c) => {
  const db = c.get("db");
  const user = c.get("user")!;
  const body = await c.req.json().catch(() => null);
  const parsed = syncSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: "Invalid sync payload" }, 400);
  }

  let currentCount = Number(
    (
      db
        .prepare("SELECT COUNT(*) AS cnt FROM projects WHERE user_id = ?")
        .get(user.id) as { cnt: number }
    ).cnt,
  );

  let synced = 0;
  let skippedLimit = 0;
  const now = Date.now();

  for (const s of parsed.data.sessions) {
    const existing = db
      .prepare("SELECT version, updated_at FROM projects WHERE id = ? AND user_id = ?")
      .get(s.id, user.id) as { version: number; updated_at: number } | undefined;

    if (!existing && user.plan === "free" && currentCount >= FREE_MAX_PROJECTS) {
      skippedLimit++;
      continue;
    }

    if (
      existing &&
      Number(existing.updated_at) > (s.updatedAt ?? s.createdAt ?? 0)
    ) {
      continue;
    }

    const version = existing ? Number(existing.version) + 1 : (s.version ?? 1);
    const stored: ProjectSession = {
      ...(s as ProjectSession),
      updatedAt: s.updatedAt ?? now,
      version,
    };

    db.prepare(
      `INSERT INTO projects (id, user_id, source_type, source_ref, phase, model_used, data_json, version, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id, user_id) DO UPDATE SET
         source_type = excluded.source_type,
         source_ref = excluded.source_ref,
         phase = excluded.phase,
         model_used = excluded.model_used,
         data_json = excluded.data_json,
         version = excluded.version,
         updated_at = excluded.updated_at`,
    ).run(
      stored.id,
      user.id,
      stored.sourceType,
      stored.sourceRef,
      stored.phase,
      stored.modelUsed ?? null,
      JSON.stringify(stored),
      version,
      stored.createdAt,
      stored.updatedAt ?? now,
    );

    if (!existing) currentCount++;
    synced++;
  }

  return c.json({ synced, skippedLimit });
});

projectRoutes.delete("/:id", (c) => {
  const db = c.get("db");
  const user = c.get("user")!;
  const id = c.req.param("id");

  db.prepare("DELETE FROM projects WHERE id = ? AND user_id = ?").run(id, user.id);
  return c.json({ ok: true });
});

projectRoutes.delete("/", (c) => {
  const db = c.get("db");
  const user = c.get("user")!;

  const info = db
    .prepare("DELETE FROM projects WHERE user_id = ?")
    .run(user.id);
  return c.json({ deleted: Number(info.changes) });
});
