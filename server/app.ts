import fs from "node:fs";
import path from "node:path";
import { Hono } from "hono";
import { serveStatic } from "@hono/node-server/serve-static";
import type { DatabaseSync } from "node:sqlite";
import { loadServerConfig, type ServerConfig } from "./config.js";
import { createDatabase } from "./db.js";
import { type AppEnv, attachSessionMiddleware } from "./middleware.js";
import { aiRoutes } from "./routes/ai.js";
import { authRoutes } from "./routes/auth.js";
import { billingRoutes } from "./routes/billing.js";
import { githubRoutes } from "./routes/github.js";
import { keyRoutes } from "./routes/keys.js";
import { projectRoutes } from "./routes/projects.js";
import { v1Routes } from "./routes/v1.js";

export interface CreateAppOptions {
  db?: DatabaseSync;
  config?: ServerConfig;
  serveStaticClient?: boolean;
  clientDir?: string;
}

export function createApp(options: CreateAppOptions = {}) {
  const config = options.config ?? loadServerConfig();
  const db = options.db ?? createDatabase(config.dbPath);
  const app = new Hono<AppEnv>();

  app.use("*", attachSessionMiddleware(db, config));

  app.get("/api/health", (c) => {
    const provider = config.openaiApiKey
      ? "openai"
      : config.geminiApiKey
        ? "gemini"
        : config.anthropicApiKey
          ? "anthropic"
          : "deterministic";

    return c.json({
      ok: true,
      service: "proof-saas",
      aiProvider: provider,
      stripeConfigured: Boolean(config.stripeSecretKey && config.stripeProPriceId),
      timestamp: Date.now(),
    });
  });

  app.route("/api/auth", authRoutes);
  app.route("/api/projects", projectRoutes);
  app.route("/api/github", githubRoutes);
  app.route("/api/ai", aiRoutes);
  app.route("/api/billing", billingRoutes);
  app.route("/api/keys", keyRoutes);
  app.route("/api/v1", v1Routes);

  app.all("/api/*", (c) => c.json({ error: "API endpoint not found" }, 404));

  const clientDir = options.clientDir ?? path.resolve("build/client");
  const shouldServeStatic =
    options.serveStaticClient ??
    (process.env.SERVE_STATIC !== "false" &&
      fs.existsSync(path.join(clientDir, "index.html")));

  if (shouldServeStatic && fs.existsSync(path.join(clientDir, "index.html"))) {
    const relativeRoot = path.relative(process.cwd(), clientDir) || ".";
    app.use("*", serveStatic({ root: relativeRoot }));
    app.get("*", (c) => {
      const html = fs.readFileSync(path.join(clientDir, "index.html"), "utf-8");
      return c.html(html);
    });
  }

  return { app, db, config };
}
