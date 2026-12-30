import fs from "node:fs";
import path from "node:path";
import { parseSource } from "./parse.js";
import type { SignalSet } from "./types.js";

export interface LocalScanResult {
  directory: string;
  rawSource: string;
  signals: SignalSet;
  scannedFiles: string[];
}

function readIfExists(filePath: string): string | null {
  try {
    if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
      return fs.readFileSync(filePath, "utf-8");
    }
  } catch {
    // ignore unreadable file
  }
  return null;
}

/**
 * Node-only local directory scanner.
 * Inspects README, dependency manifests, and architectural presence flags on disk.
 */
export function scanLocalDirectory(dirPath: string): LocalScanResult {
  const resolvedDir = path.resolve(dirPath);
  if (!fs.existsSync(resolvedDir) || !fs.statSync(resolvedDir).isDirectory()) {
    throw new Error(`Directory not found: ${resolvedDir}`);
  }

  const scannedFiles: string[] = [];
  const sections: string[] = [];

  for (const name of ["README.md", "readme.md"]) {
    const content = readIfExists(path.join(resolvedDir, name));
    if (content) {
      sections.push(content);
      scannedFiles.push(name);
      break;
    }
  }

  for (const manifest of ["package.json", "requirements.txt", "go.mod", "Cargo.toml"]) {
    const content = readIfExists(path.join(resolvedDir, manifest));
    if (content) {
      const lang = manifest === "package.json" ? "json" : "text";
      sections.push(`## Manifest (${manifest})\n\`\`\`${lang}\n${content}\n\`\`\``);
      scannedFiles.push(manifest);
    }
  }

  const hasDockerfile =
    fs.existsSync(path.join(resolvedDir, "Dockerfile")) ||
    fs.existsSync(path.join(resolvedDir, "docker-compose.yml")) ||
    fs.existsSync(path.join(resolvedDir, "docker-compose.yaml"));
  const hasCI = fs.existsSync(path.join(resolvedDir, ".github", "workflows"));
  const hasTests =
    fs.existsSync(path.join(resolvedDir, "test")) ||
    fs.existsSync(path.join(resolvedDir, "tests")) ||
    fs.existsSync(path.join(resolvedDir, "__tests__"));
  const hasMigrations =
    fs.existsSync(path.join(resolvedDir, "migrations")) ||
    fs.existsSync(path.join(resolvedDir, "prisma", "migrations")) ||
    fs.existsSync(path.join(resolvedDir, "drizzle"));
  const hasEnvExample =
    fs.existsSync(path.join(resolvedDir, ".env.example")) ||
    fs.existsSync(path.join(resolvedDir, ".env.sample"));

  const rawSource =
    sections.join("\n\n") || `# ${path.basename(resolvedDir)}\nLocal project scan.`;
  const parsed = parseSource(rawSource);

  const signals: SignalSet = {
    ...parsed,
    presence: {
      hasDockerfile: parsed.presence.hasDockerfile || hasDockerfile,
      hasCI: parsed.presence.hasCI || hasCI,
      hasTests: parsed.presence.hasTests || hasTests,
      hasMigrations: parsed.presence.hasMigrations || hasMigrations,
      hasEnvExample: parsed.presence.hasEnvExample || hasEnvExample,
    },
  };

  return {
    directory: resolvedDir,
    rawSource,
    signals,
    scannedFiles,
  };
}
