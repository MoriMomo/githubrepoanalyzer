import { describe, it, expect, vi, afterEach } from "vitest";
import { parseSource } from "@proofcheck/core";
import { runStage1, runStage2, runHotseat } from "../server/ai.js";
import { loadServerConfig } from "../server/config.js";
import { createApp } from "../server/app.js";
import { createDatabase } from "../server/db.js";

const SAMPLE_CORPUS = `# TaskFlow Worker
Express.js API + BullMQ worker with ioredis and PostgreSQL (Prisma).
Includes Dockerfile and Vitest unit tests.`;

describe("Multi-Provider LLM Engine & BYOK Fullstack Pipeline", () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it("routes gpt-4o-mini to OpenAI, parses JSON, and strips fabricated metrics in Stage 2", async () => {
    const signals = parseSource(SAMPLE_CORPUS);

    const mockFetch = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      const target = String(url);
      expect(target).toBe("https://api.openai.com/v1/chat/completions");
      const body = JSON.parse(String(init?.body)) as { model: string };
      expect(body.model).toBe("gpt-4o-mini");

      return new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify([
                  {
                    category: "systems",
                    text: "Engineered BullMQ worker queue with ioredis, improving throughput by 95% across 10k req/s",
                    grounding: ["ioredis", "BullMQ"],
                    defense: {
                      question: "How did you handle failed BullMQ jobs?",
                      script: "Configured exponential backoff retries and dead-letter inspection.",
                      codeProof: "worker.ts:L12",
                    },
                    flags: [],
                  },
                ]),
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    });
    globalThis.fetch = mockFetch as unknown as typeof fetch;

    const config = loadServerConfig({
      OPENAI_API_KEY: "sk-test-openai",
      PROOF_SECRET: "test-secret-32-chars-minimum-1234",
    });

    const res = await runStage2(
      signals,
      [{ id: "c1", category: "systems", text: "BullMQ worker", evidence: ["BullMQ"], status: "grounded" }],
      { c1: "[A] Exponential backoff retries" },
      "gpt-4o-mini",
      config,
    );

    expect(res.engineMode).toBe("openai");
    expect(res.modelUsed).toBe("gpt-4o-mini");
    expect(res.bullets).toHaveLength(1);
    // Server-side §8 enforceGrounding MUST strip ungrounded 95% / 10k req/s
    expect(res.bullets[0].text).not.toContain("95%");
    expect(res.bullets[0].flags.length).toBeGreaterThan(0);
  });

  it("routes gemini-2.5-flash to Google Gemini endpoint", async () => {
    const signals = parseSource(SAMPLE_CORPUS);

    globalThis.fetch = vi.fn(async (url: string | URL | Request) => {
      const target = String(url);
      expect(target).toContain("generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent");
      return new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      claims: [
                        {
                          id: "c1",
                          category: "systems",
                          text: "Built BullMQ queue with ioredis",
                          evidence: ["ioredis"],
                          status: "grounded",
                        },
                      ],
                      questions: [],
                    }),
                  },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }) as unknown as typeof fetch;

    const config = loadServerConfig({
      GEMINI_API_KEY: "AIza-test-gemini",
      PROOF_SECRET: "test-secret-32-chars-minimum-1234",
    });

    const res = await runStage1(signals, "gemini-2.5-flash", config);
    expect(res.engineMode).toBe("gemini");
    expect(res.modelUsed).toBe("gemini-2.5-flash");
    expect(res.claims[0].text).toContain("BullMQ");
  });

  it("routes claude-sonnet-4-20250514 to Anthropic Messages API for Hotseat evaluation", async () => {
    globalThis.fetch = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      expect(String(url)).toBe("https://api.anthropic.com/v1/messages");
      const body = JSON.parse(String(init?.body)) as { model: string };
      expect(body.model).toBe("claude-sonnet-4-20250514");
      return new Response(
        JSON.stringify({
          content: [
            {
              text: JSON.stringify({
                verdict: "DEFENSIBLE",
                groundingScore: 9,
                feedback: "Clear explanation of Redis consumer groups.",
                coachingTip: "Mention idempotency keys next time.",
              }),
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }) as unknown as typeof fetch;

    const config = loadServerConfig({
      ANTHROPIC_API_KEY: "sk-ant-test",
      PROOF_SECRET: "test-secret-32-chars-minimum-1234",
    });

    const res = await runHotseat(
      {
        category: "systems",
        text: "Built BullMQ queue with ioredis",
        grounding: ["ioredis"],
        defense: { question: "How are retries handled?", script: "Exponential backoff." },
        flags: [],
      },
      "We configured exponential backoff in BullMQ and kept Redis keys bounded.",
      "claude-sonnet-4-20250514",
      config,
    );

    expect(res.engineMode).toBe("anthropic");
    expect(res.verdict).toBe("DEFENSIBLE");
    expect(res.groundingScore).toBe(9);
  });

  it("falls back cleanly with sanitized fallbackReason on HTTP 401", async () => {
    const signals = parseSource(SAMPLE_CORPUS);
    globalThis.fetch = vi.fn(async () => new Response("Unauthorized", { status: 401 })) as unknown as typeof fetch;

    const config = loadServerConfig({
      OPENAI_API_KEY: "sk-invalid",
      PROOF_SECRET: "test-secret-32-chars-minimum-1234",
    });

    const res = await runStage1(signals, "gpt-4o-mini", config);
    expect(res.engineMode).toBe("deterministic");
    expect(res.fallbackReason).toContain("OpenAI returned HTTP 401");
    expect(res.claims.length).toBeGreaterThan(0);
  });

  it("persists encrypted BYOK LLM key via /api/auth/settings and uses it in /api/ai/status + /api/ai/test", async () => {
    const db = createDatabase(":memory:");
    const config = loadServerConfig({
      PROOF_SECRET: "test-secret-32-chars-minimum-1234",
      APP_URL: "http://localhost:3000",
    });
    const { app } = createApp({ db, config, serveStaticClient: false });

    // 1. Register user
    const regRes = await app.request("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Ada Lovelace",
        email: "ada@proof.dev",
        password: "password123",
      }),
    });
    expect(regRes.status).toBe(201);
    const cookie = regRes.headers.get("set-cookie")!.split(";")[0];

    // 2. Save BYOK OpenRouter key
    const patchRes = await app.request("/api/auth/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({
        llmProvider: "openrouter",
        llmApiKey: "sk-or-v1-test-key-123456",
      }),
    });
    expect(patchRes.status).toBe(200);
    const patchJson = (await patchRes.json()) as {
      user: { llmProvider: string; hasLlmApiKey: boolean };
    };
    expect(patchJson.user.llmProvider).toBe("openrouter");
    expect(patchJson.user.hasLlmApiKey).toBe(true);

    // 3. /api/ai/status reports user_key
    const statusRes = await app.request("/api/ai/status", {
      headers: { Cookie: cookie },
    });
    expect(statusRes.status).toBe(200);
    const statusJson = (await statusRes.json()) as {
      configuredProviders: string[];
      activeSource: string;
    };
    expect(statusJson.activeSource).toBe("user_key");
    expect(statusJson.configuredProviders).toContain("openrouter");

    // 4. /api/ai/test invokes OpenRouter with decrypted BYOK key
    globalThis.fetch = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      expect(String(url)).toBe("https://openrouter.ai/api/v1/chat/completions");
      const headers = init?.headers as Record<string, string>;
      expect(headers.Authorization).toBe("Bearer sk-or-v1-test-key-123456");
      return new Response(
        JSON.stringify({
          choices: [{ message: { content: '{"ok":true,"echo":"proof"}' } }],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }) as unknown as typeof fetch;

    const testRes = await app.request("/api/ai/test", {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ model: "openrouter/auto" }),
    });
    expect(testRes.status).toBe(200);
    const testJson = (await testRes.json()) as { ok: boolean; engineMode: string };
    expect(testJson.ok).toBe(true);
    expect(testJson.engineMode).toBe("openrouter");
  });
});
