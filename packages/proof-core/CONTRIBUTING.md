# Contributing to `@proofcheck/core`

Thank you for helping keep Proof's deterministic extraction and anti-fabrication engine rock solid!

## Local Setup

```bash
npm install
npm run build:core
npm run test
```

## Guidelines

1. Keep `@proofcheck/core` (`src/index.ts`, `src/parse.ts`, `src/grounding.ts`, `src/github.ts`) **100% browser-safe** with zero `node:*` imports.
2. Put Node-only filesystem or CLI code in `src/node.ts` or `src/cli.ts`.
3. Never weaken `enforceGrounding` or `auditBulletRisk`: every metric token not present in the source corpus must be flagged or stripped.
4. Add unit tests in `../../test/` for any new manifest detector or grounding rule.
