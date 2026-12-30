import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { Check, Terminal, ShieldCheck, Loader2 } from "lucide-react";
import { useAuthStore } from "~/lib/auth";
import { api } from "~/lib/api";
import { Navbar, Footer } from "~/components/layout";
import { Badge, Button, Card } from "~/components/ui";
import {
  BlurText,
  CountUp,
  DotGrid,
  GlareHover,
  Magnet,
  ShinyText,
  SpotlightCard,
} from "~/components/reactbits";
import { toast } from "sonner";

export default function PricingPage() {
  const { user, isAuthenticated, setUser } = useAuthStore();
  const navigate = useNavigate();
  const [interval, setInterval] = useState<"monthly" | "yearly">("monthly");
  const [isProcessing, setIsProcessing] = useState(false);

  const handleUpgrade = async () => {
    if (!isAuthenticated) {
      navigate("/login?next=/pricing");
      return;
    }

    setIsProcessing(true);
    try {
      const res = await api.checkout(interval);
      if (res.mode === "stripe" && res.url) {
        window.location.href = res.url;
        return;
      }
      if (res.user) {
        setUser(res.user);
        toast.success("Upgraded to Proof Pro (sandbox)");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Checkout failed");
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDowngrade = async () => {
    setIsProcessing(true);
    try {
      const res = await api.downgrade();
      setUser(res.user);
      toast.success("Switched back to Starter Free plan.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Downgrade failed");
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-bg text-text">
      <Navbar mode="home" />

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-12 space-y-10">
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
          <div className="relative z-10 space-y-3 max-w-2xl">
            <h1 aria-label="Free open-source core, simple SaaS for cloud and private repos">
              <BlurText
                text="Free open-source core, simple SaaS for cloud and private repos"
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
            <p className="text-sm text-text-dim font-sans leading-relaxed">
              Run the deterministic linter locally forever under MIT, or upgrade to Pro for unlimited syntheses, private GitHub repos, and Overleaf exports.
            </p>

            {/* Interval Toggle */}
            <div className="grid grid-cols-2 sm:inline-flex items-center gap-1 p-1 rounded-lg bg-surface border border-border mt-2 w-full sm:w-auto max-w-full">
              <button
                type="button"
                onClick={() => setInterval("monthly")}
                className={`px-2 sm:px-3.5 py-1.5 rounded text-[11px] sm:text-xs font-mono transition-colors cursor-pointer tabular-nums whitespace-nowrap text-center focus:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                  interval === "monthly"
                    ? "bg-surface-2 text-text font-medium border border-border"
                    : "text-text-dim hover:text-text border border-transparent"
                }`}
              >
                Monthly ($9/mo)
              </button>
              <button
                type="button"
                onClick={() => setInterval("yearly")}
                className={`px-2 sm:px-3.5 py-1.5 rounded text-[11px] sm:text-xs font-mono transition-colors cursor-pointer tabular-nums whitespace-nowrap text-center focus:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                  interval === "yearly"
                    ? "bg-surface-2 text-text font-medium border border-border"
                    : "text-text-dim hover:text-text border border-transparent"
                }`}
              >
                Yearly ($79 · -27%)
              </button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 items-stretch">
          {/* Tier 1: Open Source */}
          <GlareHover
            width="100%"
            height="100%"
            borderRadius="12px"
            background="transparent"
            borderColor="transparent"
            glareColor="#C83E2B"
            glareOpacity={0.06}
            className="w-full h-full"
            style={{ display: "flex", alignItems: "stretch" }}
          >
            <Card variant="default" padding="lg" className="flex flex-col justify-between gap-6 border-border h-full w-full">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="font-display font-bold text-base text-text">Open-Source Core</span>
                <Badge variant="neutral" size="sm">MIT</Badge>
              </div>
              <div>
                <span className="font-display text-3xl font-medium text-text tabular-nums">$0</span>
                <span className="text-xs text-text-dim font-mono ml-1">/ forever</span>
              </div>
              <p className="text-xs text-text-dim font-sans">
                Self-hostable CLI and npm package for deterministic scanning and bullet linting.
              </p>
              <ul className="space-y-2 text-xs text-text-dim font-sans">
                {[
                  "Local directory & public GitHub scan",
                  "Anti-fabrication bullet linter CLI",
                  "Programmatic TypeScript API",
                  "Zero account or cloud required",
                ].map((f) => (
                  <li key={f} className="flex items-start gap-2">
                    <Terminal className="w-3.5 h-3.5 text-accent shrink-0 mt-0.5" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
            </div>

            <Button asChild variant="secondary" size="md" className="w-full">
              <Link to="/open-source">
                Explore OSS Core
              </Link>
            </Button>
          </Card>
          </GlareHover>

          {/* Tier 2: Starter Free Cloud */}
          <GlareHover
            width="100%"
            height="100%"
            borderRadius="12px"
            background="transparent"
            borderColor="transparent"
            glareColor="#C83E2B"
            glareOpacity={0.06}
            className="w-full h-full"
            style={{ display: "flex", alignItems: "stretch" }}
          >
            <Card variant="default" padding="lg" className="flex flex-col justify-between gap-6 border-border h-full w-full">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="font-display font-bold text-base text-text">Starter Cloud</span>
                {user?.plan === "free" && (
                  <Badge variant="ok" size="sm">Current</Badge>
                )}
              </div>
              <div>
                <span className="font-display text-3xl font-medium text-text tabular-nums">$0</span>
                <span className="text-xs text-text-dim font-mono ml-1">/ month</span>
              </div>
              <p className="text-xs text-text-dim font-sans">
                Hosted workspace with Truth Drill synthesis and cloud project persistence.
              </p>
              <ul className="space-y-2 text-xs text-text-dim font-sans">
                {[
                  "5 AI-assisted bullet syntheses",
                  "Up to 3 cloud-synced projects",
                  "Public GitHub repo ingestion",
                  "Markdown, Plain Text & JSON exports",
                  "1 Developer API key (/api/v1/lint)",
                ].map((f) => (
                  <li key={f} className="flex items-start gap-2">
                    <Check className="w-3.5 h-3.5 text-ok shrink-0 mt-0.5" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
            </div>

            {user?.plan === "pro" ? (
              <Button
                type="button"
                variant="secondary"
                size="md"
                onClick={handleDowngrade}
                disabled={isProcessing}
                className="w-full"
              >
                Switch to Free
              </Button>
            ) : (
              <Button asChild variant="secondary" size="md" className="w-full">
                <Link to={isAuthenticated ? "/app" : "/login"}>
                  {isAuthenticated ? "Open Workspace" : "Start Free"}
                </Link>
              </Button>
            )}
          </Card>
          </GlareHover>

          {/* Tier 3: Pro SaaS (Obsidian Spruce Centerpiece) */}
          <SpotlightCard
            theme="dark"
            spotlightColor="rgba(125, 211, 176, 0.10)"
            intensity={0.14}
            className="!rounded-xl p-6 sm:p-7 flex flex-col justify-between gap-6 h-full !bg-[#141D1B] border border-white/15 shadow-[0_20px_44px_-22px_rgba(20,29,27,0.35)]"
          >
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <ShinyText
                  text="Proof Pro"
                  color="#FAF8F4"
                  shineColor="#E5A89D"
                  speed={3.4}
                  className="font-display font-medium text-lg"
                />
                <span className="px-2 py-0.5 rounded-md text-[11px] font-mono bg-[#C83E2B]/25 text-[#F6B8AE] border border-[#E5A89D]/30">
                  {user?.plan === "pro" ? "Active Plan" : "Pro"}
                </span>
              </div>
              <div>
                <span className="font-display text-3xl font-medium text-[#FAF8F4] tabular-nums">
                  <CountUp
                    key={interval}
                    to={interval === "monthly" ? 9 : 79}
                    from={interval === "monthly" ? 0 : 9}
                    prefix="$"
                    trigger="load"
                    duration={0.55}
                  />
                </span>
                <span className="text-xs text-[#A9B4B0] font-mono ml-1">
                  /{interval === "monthly" ? "month" : "year"}
                </span>
              </div>
              <p className="text-xs text-[#A9B4B0] font-sans">
                Built for active job seekers running multiple repos, private codebases, and mock interviews.
              </p>
              <ul className="space-y-2 text-xs text-[#D8DFDC] font-sans">
                {[
                  "Unlimited AI syntheses & Truth Drills",
                  "Unlimited cloud-synced projects",
                  "Encrypted GitHub PAT for private repos",
                  "Overleaf LaTeX (.tex) export",
                  "Senior Interviewer Hotseat simulator",
                  "Up to 5 Developer API keys",
                ].map((f) => (
                  <li key={f} className="flex items-start gap-2">
                    <Check className="w-3.5 h-3.5 stroke-[1.75] text-[#7DD3B0] shrink-0 mt-0.5" />
                    <span className="text-[#F4F1EA]">{f}</span>
                  </li>
                ))}
              </ul>
            </div>

            {user?.plan === "pro" ? (
              <Magnet magnetStrength={2.5} padding={24} wrapperClassName="w-full" innerClassName="w-full">
                <Link
                  to="/settings"
                  className="w-full h-9 px-4 rounded-lg bg-[#FAF8F4] text-[#141D1B] hover:bg-[#EFECE6] font-medium text-xs transition-colors flex items-center justify-center gap-2"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>Manage Pro in Settings</span>
                </Link>
              </Magnet>
            ) : (
              <Magnet magnetStrength={2.5} padding={24} wrapperClassName="w-full" innerClassName="w-full">
                <button
                  type="button"
                  onClick={handleUpgrade}
                  disabled={isProcessing}
                  className="w-full h-9 px-4 rounded-lg bg-[#FAF8F4] text-[#141D1B] hover:bg-[#EFECE6] font-medium text-xs transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {isProcessing ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Processing...</span>
                    </>
                  ) : (
                    <span>
                      {isAuthenticated ? "Upgrade to Pro" : "Sign In to Upgrade"}
                    </span>
                  )}
                </button>
              </Magnet>
            )}
          </SpotlightCard>
        </div>
      </main>

      <Footer />
    </div>
  );
}
