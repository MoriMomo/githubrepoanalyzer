# @proofcheck/core

Open-source (MIT) deterministic repository parser, GitHub CDN/API ingestion adapter, and anti-fabrication resume bullet linter.

## CLI Usage

```bash
# Scan a local project directory
npx @proofcheck/core scan . --json

# Scan a public or private GitHub repository
npx @proofcheck/core scan vercel/next.js
npx @proofcheck/core scan owner/private-repo --token $GITHUB_TOKEN

# Lint a resume bullet against an evidence corpus (exits 1 if MODERATE or CRITICAL)
npx @proofcheck/core lint "Spearheaded Redis caching reducing latency by 40%" --corpus README.md
```

## Programmatic API

```ts
import {
  parseSource,
  ingestGitHubRepo,
  enforceGrounding,
  auditBulletRisk,
} from "@proofcheck/core";

const signals = parseSource(readmeAndManifestText);
const audit = auditBulletRisk("Engineered Redis caching reducing latency by 40%", readmeAndManifestText);
console.log(audit.riskLevel, audit.ungroundedHits);
```

For Node.js local directory scanning:

```ts
import { scanLocalDirectory } from "@proofcheck/core/node";

const result = scanLocalDirectory("./my-project");
console.log(result.signals.stack, result.signals.presence);
```

## Open-Core Split

`@proofcheck/core` is 100% MIT-licensed and powers the deterministic extraction and grounding guarantees. The hosted **Proof Mini-SaaS** adds cloud project history, Truth Drill AI synthesis, Interviewer Hotseat simulation, encrypted GitHub PATs for private repos, Overleaf `.tex` exports, and REST API keys.
