import * as React from "react";
import { Link, useNavigate } from "react-router";
import { GitBranch } from "lucide-react";
import { Magnet, ShinyText, SpotlightCard } from "~/components/reactbits";
import { generateUUID } from "~/lib/utils";

export interface FooterProps {
  onLaunchSample?: () => void;
  className?: string;
}

export function Footer({ onLaunchSample, className = "" }: FooterProps) {
  const navigate = useNavigate();
  const [repoInput, setRepoInput] = React.useState("");

  const handleAuditSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const query = repoInput.trim();
    if (query) {
      navigate(`/app?repo=${encodeURIComponent(query)}`);
    } else {
      navigate("/app");
    }
  };

  const handleSampleClick = () => {
    if (onLaunchSample) {
      onLaunchSample();
    } else {
      const newId = generateUUID();
      navigate(`/project/${newId}`);
    }
  };

  return (
    <footer className={`w-full border-t border-border bg-surface ${className}`}>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-14 space-y-12">
        {/* Obsidian Spruce Audit Command Bar */}
        <SpotlightCard
          theme="dark"
          spotlightColor="rgba(125, 211, 176, 0.10)"
          intensity={0.14}
          className="!rounded-xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6 border border-white/10 !bg-[#141D1B]"
        >
          <div className="space-y-1.5 max-w-lg">
            <h2 className="font-display font-medium text-2xl sm:text-[1.75rem] tracking-tight text-[#FAF8F4]">
              <ShinyText
                text="Ready to audit your stack?"
                color="#FAF8F4"
                shineColor="#E5A89D"
                speed={3.6}
              />
            </h2>
            <p className="text-sm text-[#A9B4B0] font-sans">
              Scan any public GitHub repository for architectural signals, complete the truth drill, and export grounded resume bullets.
            </p>
          </div>

          <div className="w-full lg:w-auto lg:min-w-[420px] space-y-2.5">
            <form
              onSubmit={handleAuditSubmit}
              className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2"
            >
              <div className="flex items-center gap-2 flex-1 px-3 h-10 rounded-lg bg-[#1C2724] border border-white/10 focus-within:border-white/25">
                <GitBranch className="w-4 h-4 stroke-[1.5] text-[#8E9B96] shrink-0" />
                <input
                  type="text"
                  value={repoInput}
                  onChange={(e) => setRepoInput(e.target.value)}
                  placeholder="owner/repo or GitHub URL"
                  className="w-full bg-transparent text-xs font-mono text-[#FAF8F4] placeholder:text-[#7E8C87] focus:outline-none"
                />
              </div>
              <Magnet magnetStrength={2.5} padding={24}>
                <button
                  type="submit"
                  className="w-full sm:w-auto h-10 px-4 rounded-lg bg-[#FAF8F4] text-[#141D1B] font-medium text-xs hover:bg-[#EFECE6] transition-colors shrink-0 flex items-center justify-center cursor-pointer"
                >
                  Scan repository
                </button>
              </Magnet>
            </form>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-[#8E9B96]">
              <button
                type="button"
                onClick={handleSampleClick}
                className="hover:text-white transition-colors cursor-pointer underline underline-offset-4 whitespace-nowrap"
              >
                Run sample audit
              </button>
              <span>MIT core, zero fabricated metrics</span>
            </div>
          </div>
        </SpotlightCard>

        {/* Navigation Columns */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-8 text-xs font-sans">
          <div className="col-span-2 sm:col-span-2 space-y-3">
            <Link to="/" className="inline-flex items-center gap-2">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d="M8 4H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h3"
                  stroke="#141D1B"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
                <path
                  d="M16 4h3a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-3"
                  stroke="#141D1B"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
                <circle cx="12" cy="12" r="2.75" fill="#C83E2B" />
              </svg>
              <span className="font-display font-semibold text-base tracking-tight text-text">
                Proof
              </span>
            </Link>
            <p className="text-xs text-text-dim max-w-xs leading-relaxed">
              Deterministic architectural extraction and grounding engine. Turns real repositories into interview-defensible resume bullets.
            </p>
          </div>

          <div className="space-y-2.5">
            <span className="block font-medium text-text">Product</span>
            <ul className="space-y-2 text-text-dim">
              <li>
                <a href="/#reality-check" className="hover:text-text transition-colors">
                  Proof sheet
                </a>
              </li>
              <li>
                <a href="/#pipeline" className="hover:text-text transition-colors">
                  How it works
                </a>
              </li>
              <li>
                <Link to="/open-source" className="hover:text-text transition-colors">
                  Open source
                </Link>
              </li>
              <li>
                <Link to="/pricing" className="hover:text-text transition-colors">
                  Pricing
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-2.5">
            <span className="block font-medium text-text">Workspace</span>
            <ul className="space-y-2 text-text-dim">
              <li>
                <Link to="/app" className="hover:text-text transition-colors">
                  Projects
                </Link>
              </li>
              <li>
                <Link to="/project/new" className="hover:text-text transition-colors">
                  New audit
                </Link>
              </li>
              <li>
                <Link to="/login" className="hover:text-text transition-colors">
                  Sign in
                </Link>
              </li>
              <li>
                <Link to="/settings" className="hover:text-text transition-colors">
                  Settings &amp; API keys
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-2.5">
            <span className="block font-medium text-text">Engine</span>
            <ul className="space-y-2 text-text-dim font-mono">
              <li>@proofcheck/core</li>
              <li>Google X-Y-Z standard</li>
              <li>LaTeX \resumeItem</li>
              <li>POST /api/v1/lint</li>
            </ul>
          </div>
        </div>

        {/* Bottom Line */}
        <div className="pt-6 border-t border-border flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-text-muted font-mono">
          <span>Proof (MIT open-source core)</span>
          <span>Every claim traced to source</span>
        </div>
      </div>
    </footer>
  );
}
