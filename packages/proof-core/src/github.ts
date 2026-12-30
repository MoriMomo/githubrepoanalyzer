import type {
  GitHubIngestOptions,
  GitHubIngestResult,
  ParsedGitHubUrl,
} from "./types.js";

/**
 * Parses user-provided GitHub URLs or "owner/repo" shorthand strings.
 */
export function parseGitHubUrl(input: string): ParsedGitHubUrl | null {
  if (!input || typeof input !== "string") return null;
  const trimmed = input.trim();

  const fullTreeMatch = trimmed.match(
    /^https?:\/\/github\.com\/([^/\s]+)\/([^/\s]+)\/tree\/([^/\s]+)/i,
  );
  if (fullTreeMatch) {
    return {
      owner: fullTreeMatch[1],
      repo: fullTreeMatch[2].replace(/\.git$/i, ""),
      branch: fullTreeMatch[3],
    };
  }

  const fullMatch = trimmed.match(
    /^https?:\/\/github\.com\/([^/\s]+)\/([^/\s]+)(?:\/.*)?$/i,
  );
  if (fullMatch) {
    return {
      owner: fullMatch[1],
      repo: fullMatch[2].replace(/\.git$/i, ""),
    };
  }

  const shortMatch = trimmed.match(/^([^/\s]+)\/([^/\s]+)$/);
  if (shortMatch && !trimmed.startsWith("http")) {
    return {
      owner: shortMatch[1],
      repo: shortMatch[2].replace(/\.git$/i, ""),
    };
  }

  return null;
}

function buildApiHeaders(token?: string, raw = false): Record<string, string> {
  const headers: Record<string, string> = {
    "User-Agent": "proofcheck-core",
    Accept: raw ? "application/vnd.github.raw+json" : "application/vnd.github+json",
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

async function fetchRawFile(
  owner: string,
  repo: string,
  branch: string,
  filePath: string,
  options: GitHubIngestOptions = {},
): Promise<string | null> {
  const fetchFn = options.fetchImpl ?? fetch;
  const rawUrl = `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${filePath}`;
  try {
    const res = await fetchFn(rawUrl);
    if (res.ok) {
      return await res.text();
    }
  } catch {
    // Fall through to authenticated API if token present
  }

  if (options.token) {
    const apiUrl = `https://api.github.com/repos/${owner}/${repo}/contents/${filePath}?ref=${encodeURIComponent(branch)}`;
    try {
      const apiRes = await fetchFn(apiUrl, {
        headers: buildApiHeaders(options.token, true),
      });
      if (apiRes.ok) {
        return await apiRes.text();
      }
    } catch {
      return null;
    }
  }

  return null;
}

async function detectBranch(
  owner: string,
  repo: string,
  hintBranch?: string,
  options: GitHubIngestOptions = {},
): Promise<string> {
  if (hintBranch) return hintBranch;
  const fetchFn = options.fetchImpl ?? fetch;

  try {
    const probeMain = await fetchFn(
      `https://raw.githubusercontent.com/${owner}/${repo}/main/README.md`,
      { method: "HEAD" },
    );
    if (probeMain.ok) return "main";
  } catch {
    // continue
  }

  try {
    const probeMaster = await fetchFn(
      `https://raw.githubusercontent.com/${owner}/${repo}/master/README.md`,
      { method: "HEAD" },
    );
    if (probeMaster.ok) return "master";
  } catch {
    // continue
  }

  try {
    const res = await fetchFn(`https://api.github.com/repos/${owner}/${repo}`, {
      headers: buildApiHeaders(options.token),
    });
    if (res.ok) {
      const data = (await res.json()) as { default_branch?: string };
      if (data.default_branch) return data.default_branch;
    }
  } catch {
    // API unavailable or rate-limited
  }

  return "main";
}

/**
 * Ingests a public (or private, when `options.token` is supplied) GitHub repository
 * using raw CDN first, falling back to authenticated REST API and tree inspection.
 */
export async function ingestGitHubRepo(
  inputUrl: string,
  options: GitHubIngestOptions = {},
): Promise<GitHubIngestResult> {
  const parsed = parseGitHubUrl(inputUrl);
  if (!parsed) {
    throw new Error(
      "Invalid GitHub URL. Use format: https://github.com/owner/repo or owner/repo",
    );
  }

  const fetchFn = options.fetchImpl ?? fetch;
  const { owner, repo } = parsed;
  const branch = await detectBranch(owner, repo, parsed.branch, options);
  const repoRef = `https://github.com/${owner}/${repo}`;

  let readme = await fetchRawFile(owner, repo, branch, "README.md", options);
  if (!readme) {
    readme = await fetchRawFile(owner, repo, branch, "readme.md", options);
  }

  let manifestText = "";
  let manifestType = "";
  const packageJson = await fetchRawFile(owner, repo, branch, "package.json", options);
  if (packageJson) {
    manifestText = `\`\`\`json\n${packageJson}\n\`\`\``;
    manifestType = "package.json";
  } else {
    const requirements = await fetchRawFile(
      owner,
      repo,
      branch,
      "requirements.txt",
      options,
    );
    if (requirements) {
      manifestText = `\`\`\`text\n${requirements}\n\`\`\``;
      manifestType = "requirements.txt";
    } else {
      const goMod = await fetchRawFile(owner, repo, branch, "go.mod", options);
      if (goMod) {
        manifestText = `\`\`\`text\n${goMod}\n\`\`\``;
        manifestType = "go.mod";
      }
    }
  }

  const truncateSnippet = (text: string, maxLines: number) => {
    const lines = text.split("\n");
    if (lines.length <= maxLines) return text;
    return (
      lines.slice(0, maxLines).join("\n") +
      `\n// ... (${lines.length - maxLines} lines truncated)`
    );
  };

  let schemaSnippet = "";
  const schemaCandidates = [
    "prisma/schema.prisma",
    "schema.prisma",
    "db/schema.sql",
    "schema.sql",
    "drizzle/schema.ts",
  ];
  for (const cand of schemaCandidates) {
    const content = await fetchRawFile(owner, repo, branch, cand, options);
    if (content) {
      schemaSnippet += `\n\n### Database Schema (${cand})\n\`\`\`\n${truncateSnippet(content, 90)}\n\`\`\`\n`;
      break;
    }
  }

  let entrySnippet = "";
  const entryCandidates = [
    "src/index.ts",
    "src/app.ts",
    "src/server.ts",
    "src/main.ts",
    "main.go",
    "app.py",
    "server.js",
    "app.js",
    "index.ts",
    "app.ts",
  ];
  for (const cand of entryCandidates) {
    const content = await fetchRawFile(owner, repo, branch, cand, options);
    if (content) {
      entrySnippet += `\n\n### Server Entry Point (${cand})\n\`\`\`\n${truncateSnippet(content, 100)}\n\`\`\`\n`;
      break;
    }
  }

  let infraSnippet = "";
  const infraCandidates = ["docker-compose.yml", "docker-compose.yaml", "Dockerfile"];
  for (const cand of infraCandidates) {
    const content = await fetchRawFile(owner, repo, branch, cand, options);
    if (content) {
      infraSnippet += `\n\n### Infrastructure Configuration (${cand})\n\`\`\`\n${truncateSnippet(content, 60)}\n\`\`\`\n`;
      break;
    }
  }

  if (!readme && !manifestText && !schemaSnippet && !entrySnippet) {
    throw new Error(
      `Could not retrieve README, manifest, or entry files from ${owner}/${repo} on branch '${branch}'. Verify the repo is public or connect a GitHub token in Settings.`,
    );
  }

  let combinedSource = readme || `# ${repo}\nPublic GitHub repository: ${repoRef}\n`;
  if (manifestText && !combinedSource.includes(manifestText)) {
    combinedSource += `\n\n## Dependencies (${manifestType})\n${manifestText}\n`;
  }
  if (schemaSnippet || entrySnippet || infraSnippet) {
    combinedSource += `\n\n## Verified Source Implementation\n${schemaSnippet}${entrySnippet}${infraSnippet}`;
  }

  const treeFlags = {
    hasDockerfile: false,
    hasCI: false,
    hasTests: false,
    hasMigrations: false,
    hasEnvExample: false,
  };

  let warning: string | undefined;

  try {
    const treeRes = await fetchFn(
      `https://api.github.com/repos/${owner}/${repo}/git/trees/${branch}?recursive=1`,
      { headers: buildApiHeaders(options.token) },
    );

    if (treeRes.status === 403) {
      warning =
        "GitHub API rate limit reached (60/hr). Ingested core files via CDN, presence flags inferred from text.";
    } else if (treeRes.ok) {
      const treeData = (await treeRes.json()) as { tree?: Array<{ path: string }> };
      if (Array.isArray(treeData?.tree)) {
        for (const item of treeData.tree) {
          const itemPath = item.path.toLowerCase();

          if (itemPath === "dockerfile" || itemPath.startsWith("docker-compose")) {
            treeFlags.hasDockerfile = true;
          }
          if (itemPath.startsWith(".github/workflows")) {
            treeFlags.hasCI = true;
          }
          if (
            itemPath.includes("test") ||
            itemPath.includes("spec") ||
            itemPath.startsWith("__tests__")
          ) {
            treeFlags.hasTests = true;
          }
          if (
            itemPath.includes("migration") ||
            itemPath.startsWith("prisma/migrations")
          ) {
            treeFlags.hasMigrations = true;
          }
          if (itemPath === ".env.example" || itemPath === ".env.sample") {
            treeFlags.hasEnvExample = true;
          }
        }
      }
    }
  } catch {
    warning = "Could not reach GitHub tree API. Preserved raw CDN ingestion.";
  }

  return {
    rawSource: combinedSource,
    repoRef,
    owner,
    repo,
    branch,
    treeFlags,
    warning,
  };
}
