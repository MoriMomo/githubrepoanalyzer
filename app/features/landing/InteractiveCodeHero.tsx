import React, { useRef, useState } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { Terminal, Copy, Check } from "lucide-react";
import { Button } from "~/components/ui";
import {
  BlurText,
  DecryptedText,
  DotGrid,
  Magnet,
} from "~/components/reactbits";
import { cn } from "~/lib/utils";

if (typeof window !== "undefined") {
  gsap.registerPlugin(useGSAP);
}

export interface CodeLine {
  num: number;
  type: "code" | "comment" | "empty";
  indent?: boolean;
  text?: string;
  tokens?: Array<{ text: string; className: string }>;
}

const PROOF_DEMO_CODE: CodeLine[] = [
  { num: 1, type: "comment", text: "// pkg/worker/pool.go (Redis Stream Worker)" },
  { num: 2, type: "comment", text: "// Proof extracts verifiable concurrency signals" },
  { num: 3, type: "empty", text: "" },
  {
    num: 4,
    type: "code",
    tokens: [
      { text: "func ", className: "text-[#fb7185]" },
      { text: "(p *Pool) ", className: "text-[#fcd34d]" },
      { text: "DispatchJobs", className: "text-[#6ee7b7] font-medium" },
      { text: "(ctx context.Context) error {", className: "text-[#cbd5e1]" },
    ],
  },
  {
    num: 5,
    type: "code",
    indent: true,
    tokens: [
      { text: "entries, err := p.redis.", className: "text-[#94a3b8]" },
      { text: "XReadGroup", className: "text-[#6ee7b7] font-medium" },
      { text: "(ctx, &redis.XReadGroupArgs{", className: "text-[#94a3b8]" },
    ],
  },
  {
    num: 6,
    type: "code",
    indent: true,
    tokens: [
      { text: "    Group: ", className: "text-[#94a3b8]" },
      { text: '"billing-workers"', className: "text-[#fcd34d]" },
      { text: ", Streams: []string{", className: "text-[#94a3b8]" },
      { text: '"jobs:stream"', className: "text-[#fcd34d]" },
      { text: ', ">"}, Count: 50,', className: "text-[#94a3b8]" },
    ],
  },
  {
    num: 7,
    type: "code",
    indent: true,
    tokens: [{ text: "})", className: "text-[#94a3b8]" }],
  },
  { num: 8, type: "comment", indent: true, text: "// Grounded: 1,500 jobs/sec with sub-10ms dispatch latency" },
  {
    num: 9,
    type: "code",
    indent: true,
    tokens: [
      { text: "p.workerPool.", className: "text-[#94a3b8]" },
      { text: "Submit", className: "text-[#93c5fd] font-medium" },
      { text: "(func() { p.executeIdempotentCharge(entries) })", className: "text-[#f8fafc]" },
    ],
  },
  {
    num: 10,
    type: "code",
    tokens: [{ text: "}", className: "text-[#cbd5e1]" }],
  },
  { num: 11, type: "empty", text: "" },
];

export interface CodeExplanationItem {
  line: number;
  stepNumber: string;
  stepName: string;
  shortLabel: string;
  title: string;
  type: string;
  explanation: string;
  bullet: string;
  redlineRemoved?: string;
  statusBadge: string;
  statusType: "info" | "flag" | "ok";
}

const PROOF_EXPLANATIONS: Record<number, CodeExplanationItem> = {
  4: {
    line: 4,
    stepNumber: "Stage 1",
    stepName: "Ingest repository",
    shortLabel: "1. Ingest",
    title: "GitHub CDN parse",
    type: "Ingestion",
    statusBadge: "Scanned Go 1.22, Redis v9 Streams, bounded worker pool",
    statusType: "info",
    explanation:
      "Reads manifests and Go source files via raw GitHub CDN without cloning. Detects real asynchronous worker primitives rather than boilerplate.",
    bullet:
      "Detected asynchronous worker pool consuming Redis stream 'jobs:stream'.",
  },
  5: {
    line: 5,
    stepNumber: "Stage 2",
    stepName: "Redline audit",
    shortLabel: "2. Redline",
    title: "Deterministic AST audit",
    type: "Anti-fabrication",
    redlineRemoved: "improved query speed by 40%",
    statusBadge: "Stripped unmeasured claim (no benchmark harness in repo)",
    statusType: "flag",
    explanation:
      "Generic chatbots invent 40% speedups that collapse in interviews. Proof strips unmeasured claims and anchors to verifiable Redis Streams offsets.",
    bullet:
      "Bounded claim to verifiable Redis stream consumer group offsets without database lock contention.",
  },
  9: {
    line: 9,
    stepNumber: "Stage 3",
    stepName: "Interview defense",
    shortLabel: "3. Defend",
    title: "Spoken defense script",
    type: "Interview receipt",
    statusBadge: "Grounded receipt: pool.go:L9 (1,500 jobs/sec, sub-10ms dispatch)",
    statusType: "ok",
    explanation:
      "When asked why Redis Streams over Kafka: explain that Redis Streams provided atomic consumer group offsets with sub-10ms in-memory lookups without JVM cluster overhead.",
    bullet:
      "Architected asynchronous worker pool in Go using Redis streams, processing 1,500 jobs/sec with sub-10ms dispatch latency.",
  },
};

export interface InteractiveCodeHeroProps {
  headline?: React.ReactNode;
  title?: string;
  description?: React.ReactNode;
  subtitle?: string;
  primaryAction?: {
    label: string;
    onClick?: () => void;
  };
  secondaryAction?: {
    label: string;
    onClick?: () => void;
  };
  trustNotes?: React.ReactNode;
  fileName?: string;
  code?: CodeLine[];
  explanations?: Record<number, CodeExplanationItem>;
  activeLines?: number[];
  className?: string;
}

export function InteractiveCodeHero({
  headline,
  title = "Your GitHub repo, proofread for interviews",
  description,
  subtitle = "Proof reads your manifests and source files, strips unmeasured claims, and anchors every resume bullet to exact line receipts.",
  primaryAction,
  secondaryAction,
  trustNotes,
  fileName = "pkg/worker/pool.go",
  code = PROOF_DEMO_CODE,
  explanations = PROOF_EXPLANATIONS,
  activeLines = [4, 5, 9],
  className,
}: InteractiveCodeHeroProps) {
  const rootRef = useRef<HTMLElement>(null);
  const receiptBodyRef = useRef<HTMLDivElement>(null);
  const [activeLine, setActiveLine] = useState<number>(5);
  const [isCopied, setIsCopied] = useState(false);

  const { contextSafe } = useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const tl = gsap.timeline({ defaults: { ease: "power3.out" } });
        tl.from(".hero-stagger", {
          y: 22,
          opacity: 0,
          duration: 0.65,
          stagger: 0.08,
        })
          .from(
            ".hero-specimen",
            {
              y: 28,
              opacity: 0,
              duration: 0.75,
            },
            "-=0.45",
          )
          .fromTo(
            ".hero-redline-strike",
            { scaleX: 0 },
            { scaleX: 1, duration: 0.45, ease: "power2.out" },
            "-=0.2",
          );
      });
    },
    { scope: rootRef },
  );

  const selectLine = contextSafe((lineNum: number) => {
    setActiveLine(lineNum);
    if (receiptBodyRef.current) {
      gsap.fromTo(
        receiptBodyRef.current,
        { opacity: 0.35, y: 6 },
        { opacity: 1, y: 0, duration: 0.24, ease: "power2.out" },
      );
    }
  });

  const handleCopy = () => {
    const rawText = code
      .map((c) => c.text ?? c.tokens?.map((t) => t.text).join("") ?? "")
      .join("\n");
    navigator.clipboard.writeText(rawText).catch(() => {});
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2000);
  };

  const activeExplanation = explanations[activeLine];

  return (
    <section
      ref={rootRef}
      className={cn(
        "relative overflow-hidden rounded-xl px-2 py-4 sm:px-4 sm:py-8",
        className,
      )}
    >
      {/* Interactive WebGL DotGrid Backdrop with radial dissolve */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 hero-dot-mask"
      >
        <DotGrid
          dotSize={3}
          gap={22}
          baseColor="#C7C0B3"
          activeColor="#C83E2B"
          proximity={130}
          strength={0.8}
          glow={0.25}
          fade={0.18}
          opacity={0.48}
          clickShock={false}
          className="w-full h-full"
        />
      </div>

      <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
        {/* Left Column: Editorial Broadsheet Headline & Active-Voice Actions */}
        <div className="lg:col-span-6 space-y-6">
          <div className="space-y-4">
            <div className="hero-stagger">
              {headline ?? (
                <h1 aria-label={title}>
                  <BlurText
                    text={title}
                    animateBy="words"
                    direction="bottom"
                    trigger="load"
                    delay={25}
                    stepDuration={0.22}
                    blur={3}
                    distance={8}
                    className="text-4xl sm:text-5xl lg:text-[3.65rem] font-display font-medium text-text tracking-[-0.025em] leading-[1.03]"
                  />
                </h1>
              )}
            </div>

            <div className="hero-stagger">
              {description ?? (
                <p className="text-base sm:text-[17px] text-text-dim leading-relaxed max-w-[52ch] font-sans">
                  {subtitle}
                </p>
              )}
            </div>
          </div>

          {(primaryAction || secondaryAction) && (
            <div className="hero-stagger flex flex-wrap items-center gap-3 pt-1">
              {primaryAction && (
                <Magnet magnetStrength={2.5} padding={32}>
                  <Button size="lg" variant="primary" onClick={primaryAction.onClick}>
                    {primaryAction.label}
                  </Button>
                </Magnet>
              )}
              {secondaryAction && (
                <Button size="lg" variant="secondary" onClick={secondaryAction.onClick}>
                  {secondaryAction.label}
                </Button>
              )}
            </div>
          )}

          {trustNotes && <div className="hero-stagger pt-1">{trustNotes}</div>}
        </div>

        {/* Right Column: Obsidian Spruce Code Specimen fused to Cotton Proof Sheet */}
        <div className="lg:col-span-6 hero-specimen">
          <div className="rounded-xl overflow-hidden shadow-[0_1px_2px_rgba(20,29,27,0.06),0_20px_44px_-24px_rgba(20,29,27,0.20)] border border-border-strong">
            {/* Top Half: Obsidian Spruce Code Workbench */}
            <div className="bg-[#141D1B] text-[#F4F1EA]">
              <div className="flex items-center justify-between px-4 py-2.5 border-b border-white/10">
                <span className="text-xs font-mono text-[#A9B4B0] flex items-center gap-2">
                  <Terminal className="w-3.5 h-3.5 stroke-[1.5] text-[#8E9B96]" />
                  <span>{fileName}</span>
                </span>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="p-1 rounded hover:bg-white/10 text-[#8E9B96] hover:text-[#FAF8F4] transition-colors cursor-pointer"
                  title="Copy code snippet"
                >
                  {isCopied ? (
                    <Check className="w-3.5 h-3.5 stroke-[1.5] text-[#7DD3B0]" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 stroke-[1.5]" />
                  )}
                </button>
              </div>

              <div className="p-4 font-mono text-xs leading-relaxed overflow-x-auto space-y-0.5">
                {code.map((line) => {
                  const isHighlight = activeLines.includes(line.num);
                  const isSelected = activeLine === line.num;
                  return (
                    <div
                      key={line.num}
                      onClick={() => isHighlight && selectLine(line.num)}
                      className={cn(
                        "flex items-center gap-3 px-2 py-0.5 rounded transition-colors",
                        isHighlight && "cursor-pointer hover:bg-white/[0.06]",
                        isSelected && "bg-white/[0.09] border-l-2 border-[#E5A89D] pl-1.5",
                      )}
                    >
                    <span className="w-5 text-right text-[#64748b] select-none text-xs tabular-nums">
                      {line.num}
                    </span>
                    <span className={cn(line.indent && "pl-4", "flex-1")}>
                      {line.type === "comment" && (
                        <span className="text-[#8b93a6]">{line.text}</span>
                      )}
                      {line.type === "code" &&
                        line.tokens?.map((token, idx) => (
                          <span key={`${idx}-${token.text}`} className={token.className}>
                            {token.text}
                          </span>
                        ))}
                      {line.type === "empty" && <span>{"\n"}</span>}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Bottom Half: Printed White Proof Sheet Receipt */}
          <div className="bg-surface text-text border-t border-border p-4 sm:p-5 space-y-3.5">
            <div className="flex items-center gap-1 p-1 bg-surface-2 rounded-lg border border-border">
              {activeLines.map((lineNum) => {
                const isSelected = activeLine === lineNum;
                const item = explanations[lineNum];
                return (
                  <button
                    key={lineNum}
                    type="button"
                    onClick={() => selectLine(lineNum)}
                    className={`flex-1 py-1.5 px-2 rounded text-xs font-mono transition-colors cursor-pointer text-center ${
                      isSelected
                        ? "bg-surface text-text font-medium shadow-[0_1px_2px_rgba(17,19,24,0.08)]"
                        : "text-text-dim hover:text-text"
                    }`}
                  >
                    {item?.shortLabel ?? `Line ${lineNum}`}
                  </button>
                );
              })}
            </div>

            {activeExplanation && (
              <div ref={receiptBodyRef} className="space-y-3">
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="text-accent font-medium">
                    {activeExplanation.stepNumber}: {activeExplanation.stepName}
                  </span>
                  <span className="text-text-muted hidden sm:inline">
                    {activeExplanation.title}
                  </span>
                </div>

                {activeExplanation.redlineRemoved && (
                  <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg bg-flag/[0.06] border border-flag/20 text-xs font-mono">
                    <span className="relative inline-block text-flag font-medium">
                      {activeExplanation.redlineRemoved}
                      <span className="hero-redline-strike origin-left absolute left-0 right-0 top-1/2 h-[1.5px] bg-flag" />
                    </span>
                    <span className="text-[11px] text-flag">stripped (unmeasured)</span>
                  </div>
                )}

                {!activeExplanation.redlineRemoved && activeExplanation.statusBadge && (
                  <div
                    className={cn(
                      "px-3 py-2 rounded-lg text-xs font-mono border",
                      activeExplanation.statusType === "info" &&
                        "bg-accent/[0.06] text-accent border-accent/20",
                      activeExplanation.statusType === "ok" &&
                        "bg-ok/[0.06] text-ok border-ok/20",
                    )}
                  >
                    <DecryptedText
                      key={`badge-${activeLine}`}
                      text={activeExplanation.statusBadge}
                      animateOn="view"
                      sequential
                      speed={18}
                    />
                  </div>
                )}

                <p className="text-sm text-text font-medium leading-relaxed font-sans">
                  &ldquo;{activeExplanation.bullet}&rdquo;
                </p>

                <p className="pt-2.5 border-t border-border text-xs text-text-dim leading-relaxed font-sans">
                  <span className="text-text font-medium">
                    {activeLine === 9 ? "Defense script: " : "Verification: "}
                  </span>
                  {activeExplanation.explanation}
                </p>
              </div>
            )}
          </div>
          </div>
        </div>
      </div>
    </section>
  );
}
