import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { scanLocalDirectory } from "../packages/proof-core/src/node.js";

const CLI_PATH = path.resolve("packages/proof-core/dist/cli.js");

describe("Open-Source Core & CLI (@proofcheck/core)", () => {
  it("scans a local project directory and detects stack + presence flags", () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "proofcheck-scan-"));
    try {
      fs.writeFileSync(
        path.join(tmpDir, "README.md"),
        "# QueueWorker\n- Processes async jobs with Redis.\n",
      );
      fs.writeFileSync(
        path.join(tmpDir, "package.json"),
        JSON.stringify({
          name: "queue-worker",
          dependencies: { express: "^4.19.0", ioredis: "^5.3.0", pg: "^8.11.0" },
          devDependencies: { typescript: "^5.8.0", vitest: "^3.0.0" },
        }),
      );
      fs.writeFileSync(path.join(tmpDir, "Dockerfile"), "FROM node:22-alpine\n");
      fs.mkdirSync(path.join(tmpDir, ".github", "workflows"), { recursive: true });

      const result = scanLocalDirectory(tmpDir);
      expect(result.scannedFiles).toContain("README.md");
      expect(result.scannedFiles).toContain("package.json");
      expect(result.signals.stack.language).toBe("TypeScript");
      expect(result.signals.stack.frameworks).toContain("Express");
      expect(result.signals.stack.caches).toContain("Redis");
      expect(result.signals.stack.databases).toContain("PostgreSQL");
      expect(result.signals.presence.hasDockerfile).toBe(true);
      expect(result.signals.presence.hasCI).toBe(true);
      expect(result.signals.presence.hasTests).toBe(true);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it("executes compiled CLI `scan` and `lint` commands with accurate exit codes", () => {
    expect(fs.existsSync(CLI_PATH)).toBe(true);

    const scanStdout = execFileSync(
      process.execPath,
      [CLI_PATH, "scan", ".", "--json"],
      { encoding: "utf-8" },
    );
    const scanJson = JSON.parse(scanStdout);
    expect(scanJson.signals.stack.language).toBe("TypeScript");

    const cleanStdout = execFileSync(
      process.execPath,
      [
        CLI_PATH,
        "lint",
        "Engineered Redis session store with sliding TTL invalidation",
        "--json",
      ],
      { encoding: "utf-8" },
    );
    const cleanJson = JSON.parse(cleanStdout);
    expect(cleanJson.audit.riskLevel).toBe("CLEAN");

    let failedExitCode = 0;
    let failedStdout = "";
    try {
      execFileSync(
        process.execPath,
        [
          CLI_PATH,
          "lint",
          "Spearheaded Redis caching reducing latency by 40%",
          "--json",
        ],
        { encoding: "utf-8" },
      );
    } catch (err: unknown) {
      const e = err as { status?: number; stdout?: string };
      failedExitCode = e.status ?? 0;
      failedStdout = String(e.stdout ?? "");
    }

    expect(failedExitCode).toBe(1);
    const failedJson = JSON.parse(failedStdout);
    expect(failedJson.audit.riskLevel).toBe("CRITICAL");
    expect(failedJson.audit.fluffHits).toContain("spearheaded");
    expect(failedJson.audit.ungroundedHits).toContain("40%");
    expect(failedJson.sanitizedText).not.toContain("40%");
  });
});
