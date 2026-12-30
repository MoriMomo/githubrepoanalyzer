import { Link, useNavigate } from "react-router";
import { Check, X, Cpu } from "lucide-react";
import { generateUUID } from "~/lib/utils";
import {
  InteractiveCodeHero,
  InteractiveRealityCheckDemo,
  ScrollPipelineDemo,
} from "~/features/landing";
import {
  AnimatedContent,
  GlareHover,
  LogoLoop,
  ShinyText,
  SpotlightCard,
  type LogoItem,
} from "~/components/reactbits";
import { Navbar, Footer } from "~/components/layout";

const STACK_LOGOS: LogoItem[] = [
  "Go 1.22",
  "TypeScript",
  "Python",
  "Rust",
  "Redis Streams",
  "PostgreSQL",
  "Docker Compose",
  "Prisma ORM",
  "Next.js",
  "FastAPI",
  "GitHub Actions",
  "Overleaf LaTeX",
].map((label) => ({
  node: (
    <span className="inline-flex items-center gap-3 text-xs font-mono text-text-dim whitespace-nowrap">
      <span>{label}</span>
      <span aria-hidden="true" className="text-text-muted">/</span>
    </span>
  ),
  title: label,
}));

export default function HomePage() {
  const navigate = useNavigate();

  const handleLaunchSample = () => {
    const newId = generateUUID();
    navigate(`/project/${newId}`);
  };

  return (
    <div className="min-h-screen flex flex-col bg-bg text-text selection:bg-accent/15 selection:text-accent">
      <Navbar mode="home" />

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 pt-10 sm:pt-14 pb-20 space-y-20">
        {/* 1. Hero: Obsidian Spruce Code Specimen + Attached Cotton Proof Sheet */}
        <InteractiveCodeHero
          primaryAction={{
            label: "Audit a repository",
            onClick: () => navigate("/app"),
          }}
          secondaryAction={{
            label: "Run sample audit",
            onClick: handleLaunchSample,
          }}
          trustNotes={
            <p className="text-xs font-mono text-text-muted">
              MIT open-source parser. Inspects public repos via raw GitHub CDN without cloning.
            </p>
          }
          fileName="pkg/worker/pool.go"
        />

        {/* 1b. Typographic Manifest Ticker on Hairline Rules */}
        <section className="border-y border-border py-3.5">
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-6">
            <span className="text-[11px] font-mono text-text-muted shrink-0">
              Parsed deterministically
            </span>
            <div className="flex-1 overflow-hidden">
              <LogoLoop
                logos={STACK_LOGOS}
                speed={42}
                direction="left"
                gap={12}
                logoHeight={24}
                pauseOnHover
                fadeOut
                fadeOutColor="#EFECE6"
                ariaLabel="Supported stacks and manifests"
              />
            </div>
          </div>
        </section>

        {/* 2. Printed Resume Proof Sheet */}
        <AnimatedContent distance={26} duration={0.55} threshold={0.1} once>
          <div className="pt-12 border-t border-border">
            <InteractiveRealityCheckDemo />
          </div>
        </AnimatedContent>

        {/* 3. Architectural Pipeline (GSAP ScrollTrigger) */}
        <section id="pipeline" className="pt-12 border-t border-border space-y-8">
          <div className="space-y-2 max-w-xl">
            <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-[-0.02em] text-text">
              From raw manifests to interview receipts
            </h2>
            <p className="text-sm text-text-dim font-sans">
              Inspect each stage of the deterministic pipeline from ingestion to defense script.
            </p>
          </div>

          <ScrollPipelineDemo />
        </section>

        {/* 4. Editorial Capability Ledger (Horizontal Hairline Rows) */}
        <section id="capabilities" className="pt-12 border-t border-border space-y-8">
          <div className="space-y-2 max-w-xl">
            <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-[-0.02em] text-text">
              Built to survive technical screens
            </h2>
            <p className="text-sm text-text-dim font-sans">
              Every claim is checked against your repository corpus before it reaches your resume.
            </p>
          </div>

          <div className="divide-y divide-border border-y border-border">
            {/* Row 1 */}
            <div className="py-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-5 space-y-1.5">
                <span className="text-xs font-mono text-accent tabular-nums">01</span>
                <h3 className="font-display font-semibold text-base text-text">
                  Deterministic AST verifier
                </h3>
                <p className="text-sm text-text-dim leading-relaxed font-sans max-w-md">
                  Every generated metric is tested against your source corpus. Unsubstantiated numbers and fluff verbs are stripped automatically.
                </p>
              </div>
              <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3 font-mono text-xs">
                <div className="p-3.5 rounded-lg bg-surface border border-flag/25 flex items-start gap-2 text-flag">
                  <X className="w-4 h-4 stroke-[1.5] shrink-0 mt-0.5" />
                  <div>
                    <div className="font-medium line-through">&ldquo;10k req/s&rdquo;</div>
                    <div className="text-text-dim mt-0.5">No load benchmark found in repo</div>
                  </div>
                </div>
                <div className="p-3.5 rounded-lg bg-surface border border-ok/25 flex items-start gap-2 text-ok">
                  <Check className="w-4 h-4 stroke-[1.5] shrink-0 mt-0.5" />
                  <div>
                    <div className="font-medium">ioredis TTL config</div>
                    <div className="text-text-dim mt-0.5">Matched src/cache.ts:L42</div>
                  </div>
                </div>
              </div>
            </div>

            {/* Row 2 */}
            <div className="py-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-5 space-y-1.5">
                <span className="text-xs font-mono text-accent tabular-nums">02</span>
                <h3 className="font-display font-semibold text-base text-text">
                  Interviewer hotseat simulator
                </h3>
                <p className="text-sm text-text-dim leading-relaxed font-sans max-w-md">
                  Practice answering follow-up questions on concurrency, failure modes, and schema trade-offs before sitting down with a staff engineer.
                </p>
              </div>
              <div className="lg:col-span-7">
                <div className="p-4 rounded-xl bg-surface border border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <p className="text-xs text-text font-sans leading-relaxed">
                    &ldquo;Walk me through how you measured that 40% query speedup under load?&rdquo;
                  </p>
                  <span className="text-xs font-mono text-ok shrink-0">Defense script ready</span>
                </div>
              </div>
            </div>

            {/* Row 3 */}
            <div className="py-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-5 space-y-1.5">
                <span className="text-xs font-mono text-accent tabular-nums">03</span>
                <h3 className="font-display font-semibold text-base text-text">
                  Traceable lineage &amp; LaTeX export
                </h3>
                <p className="text-sm text-text-dim leading-relaxed font-sans max-w-md">
                  Trace every bullet back to manifest keys, file paths, and Truth Drill answers, then export directly to Overleaf LaTeX, Markdown, or JSON.
                </p>
              </div>
              <div className="lg:col-span-7 flex flex-wrap items-center gap-2 font-mono text-xs">
                <span className="px-3 py-1.5 rounded-lg bg-surface border border-border text-text-dim">
                  package.json
                </span>
                <span className="text-text-muted">/</span>
                <span className="px-3 py-1.5 rounded-lg bg-surface border border-border text-text">
                  src/cache.ts:L42
                </span>
                <span className="text-text-muted">/</span>
                <span className="px-3 py-1.5 rounded-lg bg-ok/10 border border-ok/25 text-ok font-medium">
                  \resumeItem
                </span>
                <span className="px-3 py-1.5 rounded-lg bg-surface border border-border text-text-dim flex items-center gap-1.5 ml-auto">
                  <Cpu className="w-3.5 h-3.5 stroke-[1.5]" />
                  <span>GPT-5 / Claude / Gemini</span>
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* 5. Open-Core Split: Carbon CLI vs White Proof Cloud */}
        <AnimatedContent distance={26} duration={0.55} threshold={0.1} once>
          <section className="pt-4 space-y-8">
            <div className="space-y-2 max-w-xl">
              <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-[-0.02em] text-text">
                Open-source core and hosted workspace
              </h2>
              <p className="text-sm text-text-dim font-sans">
                Run the deterministic linter in CI under MIT, or use the hosted workspace for private repositories and developer API keys.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <SpotlightCard
                theme="dark"
                spotlightColor="rgba(125, 211, 176, 0.09)"
                intensity={0.14}
                className="!rounded-xl p-6 sm:p-8 flex flex-col justify-between gap-5 border border-white/10 !bg-[#141D1B]"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs font-mono">
                    <ShinyText
                      text="@proofcheck/core"
                      color="#FAF8F4"
                      shineColor="#E5A89D"
                      speed={3.4}
                      className="font-medium"
                    />
                    <span className="text-[#7DD3B0]">MIT license</span>
                  </div>
                  <p className="text-sm text-[#A9B4B0] leading-relaxed font-sans">
                    Deterministic manifest parser, GitHub CDN adapter, and anti-fabrication bullet linter CLI.
                  </p>
                  <pre className="p-3.5 rounded-lg bg-[#1C2724] border border-white/10 font-mono text-xs text-[#F4F1EA] whitespace-pre-wrap break-words">
                    npx @proofcheck/core scan . --json
                  </pre>
                </div>
                <Link
                  to="/open-source"
                  className="text-xs font-mono text-[#E5A89D] hover:underline"
                >
                  Explore open-source core and live linter
                </Link>
              </SpotlightCard>

              <GlareHover
                width="100%"
                height="100%"
                borderRadius="12px"
                background="transparent"
                borderColor="transparent"
                glareColor="#C83E2B"
                glareOpacity={0.06}
                className="block w-full h-full"
              >
                <div className="proof-sheet rounded-xl p-6 sm:p-8 flex flex-col justify-between space-y-5 h-full w-full">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between text-xs font-mono">
                      <span className="text-text font-medium">Proof Cloud</span>
                      <span className="text-text-dim tabular-nums">Free ($0) or Pro ($9/mo)</span>
                    </div>
                    <p className="text-sm text-text-dim leading-relaxed font-sans">
                      Persistent project history, AI Truth Drill &amp; Hotseat defense, encrypted GitHub PATs for private repos, Overleaf <code className="font-mono">.tex</code> exports, and REST API keys.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-4 pt-2">
                    <Link
                      to="/pricing"
                      className="h-9 px-4 rounded-lg bg-[#141D1B] text-[#FAF8F4] font-medium text-xs hover:bg-[#1F2B28] transition-colors flex items-center"
                    >
                      View pricing
                    </Link>
                    <Link
                      to="/login"
                      className="text-xs font-medium text-text-dim hover:text-text transition-colors"
                    >
                      Sign in
                    </Link>
                  </div>
                </div>
              </GlareHover>
            </div>
          </section>
        </AnimatedContent>
      </main>

      <Footer onLaunchSample={handleLaunchSample} />
    </div>
  );
}
