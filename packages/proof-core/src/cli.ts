#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import {
  auditBulletRisk,
  enforceGrounding,
  ingestGitHubRepo,
  parseGitHubUrl,
  parseSource,
} from "./index.js";
import { scanLocalDirectory } from "./node.js";

const VERSION = "0.1.0";

function printHelp(): void {
  console.log(`proofcheck v${VERSION} — Open-Source Architectural Scanner & Bullet Linter (MIT)

Usage:
  proofcheck scan <dir-or-github-url> [--json] [--token <gh_token>]
  proofcheck lint "<bullet>" [--corpus <path>] [--json]
  proofcheck --help
  proofcheck --version

Examples:
  proofcheck scan . --json
  proofcheck scan vercel/next.js
  proofcheck lint "Spearheaded Redis caching reducing latency by 40%" --corpus README.md
`);
}

function getFlagValue(args: string[], flag: string): string | undefined {
  const idx = args.indexOf(flag);
  if (idx !== -1 && idx + 1 < args.length) {
    return args[idx + 1];
  }
  return undefined;
}

async function runScan(args: string[]): Promise<number> {
  const target = args.find((a) => !a.startsWith("-")) || ".";
  const asJson = args.includes("--json");
  const token = getFlagValue(args, "--token") || process.env.GITHUB_TOKEN;

  const isLocal = fs.existsSync(path.resolve(target));
  const ghParsed = !isLocal ? parseGitHubUrl(target) : null;

  if (ghParsed) {
    const ingested = await ingestGitHubRepo(target, { token });
    const signals = parseSource(ingested.rawSource);
    signals.presence = {
      hasDockerfile: signals.presence.hasDockerfile || ingested.treeFlags.hasDockerfile,
      hasCI: signals.presence.hasCI || ingested.treeFlags.hasCI,
      hasTests: signals.presence.hasTests || ingested.treeFlags.hasTests,
      hasMigrations: signals.presence.hasMigrations || ingested.treeFlags.hasMigrations,
      hasEnvExample: signals.presence.hasEnvExample || ingested.treeFlags.hasEnvExample,
    };

    const payload = {
      target: ingested.repoRef,
      branch: ingested.branch,
      warning: ingested.warning ?? null,
      signals: {
        stack: signals.stack,
        presence: signals.presence,
        declaredFeatures: signals.declaredFeatures,
      },
    };

    if (asJson) {
      console.log(JSON.stringify(payload, null, 2));
    } else {
      console.log(`Scanned GitHub repo: ${payload.target} (${payload.branch})`);
      console.log("Stack:", JSON.stringify(payload.signals.stack));
      console.log("Presence:", JSON.stringify(payload.signals.presence));
      if (payload.warning) console.warn("Warning:", payload.warning);
    }
    return 0;
  }

  const local = scanLocalDirectory(target);
  const payload = {
    target: local.directory,
    scannedFiles: local.scannedFiles,
    signals: {
      stack: local.signals.stack,
      presence: local.signals.presence,
      declaredFeatures: local.signals.declaredFeatures,
    },
  };

  if (asJson) {
    console.log(JSON.stringify(payload, null, 2));
  } else {
    console.log(`Scanned directory: ${payload.target}`);
    console.log(`Files: ${payload.scannedFiles.join(", ") || "none"}`);
    console.log("Stack:", JSON.stringify(payload.signals.stack));
    console.log("Presence:", JSON.stringify(payload.signals.presence));
  }
  return 0;
}

function runLint(args: string[]): number {
  const asJson = args.includes("--json");
  const corpusPath = getFlagValue(args, "--corpus");

  const positional: string[] = [];
  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--corpus") {
      i++;
      continue;
    }
    if (args[i].startsWith("-")) continue;
    positional.push(args[i]);
  }

  const bulletText = positional.join(" ").trim();
  if (!bulletText) {
    console.error("Error: Provide a resume bullet string to lint.");
    return 2;
  }

  let corpus = "";
  if (corpusPath) {
    const resolved = path.resolve(corpusPath);
    if (!fs.existsSync(resolved)) {
      console.error(`Error: Corpus file not found: ${resolved}`);
      return 2;
    }
    corpus = fs.readFileSync(resolved, "utf-8");
  }

  const audit = auditBulletRisk(bulletText, corpus);
  const [sanitized] = enforceGrounding(
    [
      {
        category: "systems",
        text: bulletText,
        grounding: [],
        defense: { question: "", script: "" },
        flags: [],
      },
    ],
    corpus,
  );

  const payload = {
    audit,
    sanitizedText: sanitized.text,
    flags: sanitized.flags,
  };

  if (asJson) {
    console.log(JSON.stringify(payload, null, 2));
  } else {
    console.log(`Risk Level: ${audit.riskLevel}`);
    console.log(`Diagnosis:  ${audit.diagnosis}`);
    if (audit.ungroundedHits.length > 0) {
      console.log(`Ungrounded: ${audit.ungroundedHits.join(", ")}`);
    }
    if (audit.fluffHits.length > 0) {
      console.log(`Fluff:      ${audit.fluffHits.join(", ")}`);
    }
    if (audit.inflatedTerms.length > 0) {
      console.log(`Scope:      ${audit.inflatedTerms.join(", ")}`);
    }
    console.log(`Sanitized:  ${sanitized.text}`);
  }

  return audit.riskLevel === "CLEAN" ? 0 : 1;
}

async function main(): Promise<void> {
  const [, , cmd, ...rest] = process.argv;

  if (!cmd || cmd === "--help" || cmd === "-h") {
    printHelp();
    process.exit(0);
  }
  if (cmd === "--version" || cmd === "-v") {
    console.log(VERSION);
    process.exit(0);
  }

  try {
    if (cmd === "scan") {
      const code = await runScan(rest);
      process.exit(code);
    }
    if (cmd === "lint") {
      const code = runLint(rest);
      process.exit(code);
    }
    console.error(`Unknown command: ${cmd}`);
    printHelp();
    process.exit(2);
  } catch (err) {
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  }
}

main();
