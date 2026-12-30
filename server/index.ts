import fs from "node:fs";
import path from "node:path";
import { serve } from "@hono/node-server";
import { createApp } from "./app.js";
import { loadServerConfig } from "./config.js";

const config = loadServerConfig();
const clientIndex = path.resolve("build/client/index.html");
const hasBuiltClient =
  process.env.SERVE_STATIC !== "false" && fs.existsSync(clientIndex);

// In production (`node dist-server/index.js` or when build/client exists and PORT is used),
// listen on PORT (default 3000). In dev API-only watch mode, listen on API_PORT (default 3001).
const isDevApiOnly =
  (process.argv.includes("--api-only") ||
    process.argv.some((a) => a.replace(/\\/g, "/").includes("server/index.ts"))) &&
  process.env.SERVE_STATIC !== "true" &&
  !process.env.PORT;
const listenPort = isDevApiOnly ? config.apiPort : config.port;

const { app } = createApp({
  config,
  serveStaticClient: !isDevApiOnly && hasBuiltClient,
});

serve({ fetch: app.fetch, port: listenPort }, (info) => {
  console.log(
    `[proof-server] Listening on http://localhost:${info.port} (static=${!isDevApiOnly && hasBuiltClient})`,
  );
});
