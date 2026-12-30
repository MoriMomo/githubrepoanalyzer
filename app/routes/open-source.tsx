import { useMemo, useState } from "react";
import { Link } from "react-router";
import {
  Terminal,
  ShieldCheck,
  Copy,
  CheckCircle2,
  AlertTriangle,
  Code2,
  ArrowRight,
  Package,
} from "lucide-react";
import { auditBulletRisk, enforceGrounding } from "@proofcheck/core";
import { Navbar, Footer } from "~/components/layout";
import { Badge, Button, Card } from "~/components/ui";
import {
  BlurText,
  DotGrid,
  Magnet,
  SpotlightCard,
} from "~/components/reactbits";
import { toast } from "sonner";

const DEFAULT_BULLET =
  "Spearheaded Redis caching layer, improving query latency by 40% across distributed microservices.";
const DEFAULT_CORPUS =
  "Built with Express, ioredis, and PostgreSQL. Configured Docker and Vitest unit tests.";

export default function OpenSourcePage() {
  const [bullet, setBullet] = useState(DEFAULT_BULLET);
  const [corpus, setCorpus] = useState(DEFAULT_CORPUS);

  const lintResult = useMemo(() => {
    const audit = auditBulletRisk(bullet, corpus);
    const [sanitized] = enforceGrounding(
      [
        {
          category: "systems",
          text: bullet,
          grounding: [],
          defense: { question: "", script: "" },
          flags: [],
        },
      ],
      corpus,
    );
    return { audit, sanitized };
  }, [bullet, corpus]);

  const copyCommand = (cmd: string) => {
    navigator.clipboard.writeText(cmd);
    toast.success("Copied command to clipboard");
  };

  return (
    <div className="min-h-screen flex flex-col bg-bg text-text">
      <Navbar mode="home" />

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-12 space-y-10">
        {/* Header */}
        <div className="relative overflow-hidden rounded-xl border border-border bg-surface/65 p-6 sm:p-8">
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 hero-dot-mask">
            <DotGrid
              dotSize={3}
              gap={22}
              baseColor="#C7C0B3"
              activeColor="#C83E2B"
              proximity={120}
              opacity={0.45}
              clickShock={false}
              className="w-full h-full"
            />
          </div>
          <div className="relative z-10 space-y-3">
            <h1 aria-label="Open-source core & CLI">
              <BlurText
                text="Open-source core & CLI"
                animateBy="words"
                direction="bottom"
                trigger="load"
                delay={25}
                stepDuration={0.22}
                blur={3}
                distance={8}
                className="font-display text-3xl sm:text-4xl font-medium tracking-[-0.02em] text-text"
              />
            </h1>
            <p className="text-sm text-text-dim max-w-2xl leading-relaxed font-sans">
              Proof follows an open-core model. The deterministic AST/manifest parser, GitHub CDN adapter, and anti-fabrication bullet linter are 100% open-source (MIT) so any engineer can audit the grounding rules or run them in CI.
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <Badge variant="ok" size="sm">
                MIT license
              </Badge>
              <Badge variant="neutral" size="sm">
                @proofcheck/core v0.1.0
              </Badge>
            </div>
          </div>
        </div>

        {/* Open-Core Split */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Card variant="default" padding="md" className="space-y-3 border-border">
            <div className="flex items-center gap-2 text-accent font-mono text-xs font-semibold">
              <Package className="w-4 h-4" />
              <span>packages/proof-core (MIT Open Source)</span>
            </div>
            <ul className="space-y-1.5 text-xs text-text-dim font-sans">
              <li>&bull; <code className="font-mono text-text">parseSource()</code> — deterministic stack &amp; presence extraction</li>
              <li>&bull; <code className="font-mono text-text">auditBulletRisk()</code> — fluff, metric, &amp; scope inflation linter</li>
              <li>&bull; <code className="font-mono text-text">enforceGrounding()</code> — strips ungrounded metrics automatically</li>
              <li>&bull; <code className="font-mono text-text">proofcheck</code> CLI — local directory &amp; GitHub scanner</li>
            </ul>
          </Card>

          <Card variant="default" padding="md" className="space-y-3 border-accent/30">
            <div className="flex items-center gap-2 text-text font-mono text-xs font-semibold">
              <ShieldCheck className="w-4 h-4 text-accent" />
              <span>Proof Mini-SaaS (Hosted Cloud)</span>
            </div>
            <ul className="space-y-1.5 text-xs text-text-dim font-sans">
              <li>&bull; Persistent SQLite project library &amp; versioned history</li>
              <li>&bull; AI Truth Drill &amp; Senior Interviewer Hotseat simulator</li>
              <li>&bull; Encrypted GitHub PATs for private repository scans</li>
              <li>&bull; Overleaf <code className="font-mono text-text">.tex</code> export, Stripe billing &amp; REST API keys</li>
            </ul>
            <div className="pt-1">
              <Link to="/pricing" className="text-xs font-mono text-accent hover:underline">
                Compare Free vs Pro &rarr;
              </Link>
            </div>
          </Card>
        </div>

        {/* CLI Quickstart */}
        <section className="space-y-3">
          <h2 className="font-display text-lg font-bold text-text flex items-center gap-2">
            <Terminal className="w-4 h-4 text-accent" />
            <span>CLI Quickstart</span>
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {[
              {
                label: "Scan local project or GitHub repo",
                cmd: "npx @proofcheck/core scan . --json",
              },
              {
                label: "Lint a resume bullet in CI (exits 1 on risk)",
                cmd: 'npx @proofcheck/core lint "Optimized DB by 40%" --corpus README.md',
              },
            ].map((item) => (
              <SpotlightCard
                key={item.cmd}
                theme="dark"
                spotlightColor="rgba(125, 211, 176, 0.09)"
                intensity={0.14}
                className="p-4 !rounded-xl border border-white/10 flex flex-col gap-2.5 !bg-[#141D1B]"
              >
                <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-[#A9B4B0]">
                  <span>{item.label}</span>
                  <button
                    type="button"
                    onClick={() => copyCommand(item.cmd)}
                    className="text-[#E5A89D] hover:underline flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <Copy className="w-3 h-3" />
                    <span>Copy</span>
                  </button>
                </div>
                <pre className="p-3 rounded-lg bg-[#1C2724] border border-white/10 font-mono text-[11px] sm:text-xs text-[#F4F1EA] whitespace-pre-wrap break-words">
                  {item.cmd}
                </pre>
              </SpotlightCard>
            ))}
          </div>
        </section>

        {/* Interactive Browser Playground */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-bold text-text flex items-center gap-2">
                <Code2 className="w-4 h-4 text-accent" />
                <span>Live Browser Bullet Linter (@proofcheck/core)</span>
              </h2>
              <p className="text-xs text-text-dim font-sans">
                Runs 100% locally in your browser using the exact open-source engine.
              </p>
            </div>
            <Magnet magnetStrength={3} padding={28}>
              <Button asChild variant="primary" size="sm">
                <Link to="/project/new">
                  <span>Run Full 4-Stage Scan</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </Button>
            </Magnet>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card variant="default" padding="md" className="space-y-3 border-border">
              <div className="space-y-1.5">
                <label
                  htmlFor="oss-bullet-input"
                  className="text-xs font-mono text-text-dim block"
                >
                  Candidate Resume Bullet
                </label>
                <textarea
                  id="oss-bullet-input"
                  rows={3}
                  value={bullet}
                  onChange={(e) => setBullet(e.target.value)}
                  className="w-full p-3 rounded-lg bg-bg border border-border text-xs font-mono text-text focus:outline-none focus:ring-1 focus:ring-accent"
                />
              </div>
              <div className="space-y-1.5">
                <label
                  htmlFor="oss-corpus-input"
                  className="text-xs font-mono text-text-dim block"
                >
                  Evidence Corpus (README / Truth Drill Answers)
                </label>
                <textarea
                  id="oss-corpus-input"
                  rows={4}
                  value={corpus}
                  onChange={(e) => setCorpus(e.target.value)}
                  className="w-full p-3 rounded-lg bg-bg border border-border text-xs font-mono text-text focus:outline-none focus:ring-1 focus:ring-accent"
                />
              </div>
            </Card>

            <Card variant="default" padding="md" className="space-y-4 border-border">
              <div className="flex items-center justify-between border-b border-border pb-3">
                <span className="text-xs font-mono text-text-dim">Deterministic Verdict</span>
                <Badge
                  variant={
                    lintResult.audit.riskLevel === "CLEAN"
                      ? "ok"
                      : lintResult.audit.riskLevel === "MODERATE"
                        ? "warn"
                        : "flag"
                  }
                  size="sm"
                >
                  {lintResult.audit.riskLevel === "CLEAN" ? (
                    <CheckCircle2 className="w-3 h-3" />
                  ) : (
                    <AlertTriangle className="w-3 h-3" />
                  )}
                  <span>{lintResult.audit.riskLevel}</span>
                </Badge>
              </div>

              <p className="text-xs text-text leading-relaxed font-sans">
                {lintResult.audit.diagnosis}
              </p>

              <div className="grid grid-cols-3 gap-2 text-xs font-mono">
                <div className="p-3 rounded-lg bg-surface-2 border border-border">
                  <span className="text-text-muted block text-xs">Ungrounded</span>
                  <span className="text-flag font-medium">
                    {lintResult.audit.ungroundedHits.join(", ") || "None"}
                  </span>
                </div>
                <div className="p-3 rounded-lg bg-surface-2 border border-border">
                  <span className="text-text-muted block text-xs">Fluff words</span>
                  <span className="text-warn font-medium">
                    {lintResult.audit.fluffHits.join(", ") || "None"}
                  </span>
                </div>
                <div className="p-3 rounded-lg bg-surface-2 border border-border">
                  <span className="text-text-muted block text-xs">Scope flags</span>
                  <span className="text-info font-medium">
                    {lintResult.audit.inflatedTerms.join(", ") || "None"}
                  </span>
                </div>
              </div>

              <div className="p-3 rounded-lg bg-bg border border-border space-y-1">
                <span className="text-xs font-mono text-accent block">
                  Grounded output
                </span>
                <p className="text-xs font-sans text-text leading-relaxed">
                  {lintResult.sanitized.text || "(empty)"}
                </p>
              </div>
            </Card>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
