# Proof — Open-Core Architectural Extraction & Grounding SaaS

> **Turn real software engineering projects into defensible, interview-survivable resume bullets with zero invented metrics.**

Proof uses an **Open-Core** architecture:
1. **Open-Source Core (`packages/proof-core`, MIT):** Deterministic AST/manifest parser, GitHub CDN/API ingestion adapter, anti-fabrication bullet linter (`enforceGrounding` / `auditBulletRisk`), and runnable CLI (`proofcheck`).
2. **Hosted Mini-SaaS (`server/` + `app/`):** Hono + SQLite (`node:sqlite`) full-stack app with email/password auth, encrypted GitHub PATs for private repos, AI Truth Drill & Hotseat synthesis, Stripe/Sandbox billing, and Developer REST API keys (`/api/v1/lint`).

---

## Quick Start

```bash
# 1. Install dependencies & link @proofcheck/core workspace
npm install

# 2. Run full-stack development (Hono API on :3001 + Vite React Router SPA on :5173)
npm run dev
```

Open [http://localhost:5173](http://localhost:5173).

### Production Build & Run

```bash
npm run build
npm start
```

Serves both the React SPA and `/api/*` from `http://localhost:3000`.

---

## Open-Source CLI (`@proofcheck/core`)

```bash
npm run build:core

# Scan a local project or GitHub repository
node packages/proof-core/dist/cli.js scan . --json
node packages/proof-core/dist/cli.js scan vercel/next.js

# Lint a resume bullet against an evidence corpus (exits 1 on MODERATE/CRITICAL risk)
node packages/proof-core/dist/cli.js lint "Spearheaded Redis caching reducing latency by 40%" --corpus README.md
```

---

## Environment Variables

Copy `.env.example` to `.env` if you want to enable optional live LLM or Stripe integrations (everything works out-of-the-box locally using the deterministic engine and Sandbox Checkout):

- `PORT` (default `3000`), `API_PORT` (default `3001`)
- `PROOF_DB_PATH` (default `./data/proof.sqlite`)
- `PROOF_SECRET` (32+ char secret for AES-256-GCM GitHub PAT encryption)
- `OPENAI_API_KEY`, `GEMINI_API_KEY`, `ANTHROPIC_API_KEY` (optional)
- `STRIPE_SECRET_KEY`, `STRIPE_PRO_PRICE_ID`, `STRIPE_WEBHOOK_SECRET` (optional)

---

## Verification

```bash
npm run typecheck
npm run lint
npm run test
npm run build
```
