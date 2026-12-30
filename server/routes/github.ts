import { Hono } from "hono";
import { z } from "zod";
import { ingestGitHubRepo, parseSource } from "@proofcheck/core";
import type { AppEnv } from "../middleware.js";
import { decryptSecret } from "../security.js";

const ingestSchema = z.object({
  url: z.string().trim().min(1).max(300),
  token: z.string().trim().optional(),
});

export const githubRoutes = new Hono<AppEnv>();

githubRoutes.post("/ingest", async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = ingestSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: "Provide a valid GitHub URL or owner/repo." }, 400);
  }

  const user = c.get("user");
  const config = c.get("config");

  let token = parsed.data.token;
  if (!token && user?.github_token_enc) {
    try {
      token = decryptSecret(user.github_token_enc, config.secret);
    } catch {
      // ignore corrupted token
    }
  }

  try {
    const result = await ingestGitHubRepo(parsed.data.url, { token });
    const signals = parseSource(result.rawSource);
    signals.presence = {
      hasDockerfile: signals.presence.hasDockerfile || result.treeFlags.hasDockerfile,
      hasCI: signals.presence.hasCI || result.treeFlags.hasCI,
      hasTests: signals.presence.hasTests || result.treeFlags.hasTests,
      hasMigrations: signals.presence.hasMigrations || result.treeFlags.hasMigrations,
      hasEnvExample: signals.presence.hasEnvExample || result.treeFlags.hasEnvExample,
    };

    return c.json({
      ...result,
      signals,
      usedToken: Boolean(token),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to ingest repository";
    return c.json({ error: message }, 400);
  }
});
