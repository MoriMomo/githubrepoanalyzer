import { useRef, useState, useEffect } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import {
  Play,
  Pause,
  RotateCcw,
  Terminal,
  ShieldCheck,
  Check,
  Copy,
  X,
} from "lucide-react";
import { Badge } from "~/components/ui/Badge";
import {
  DEMO_SCENARIOS,
  DEMO_STAGES,
  type DemoScenario,
} from "./realityCheckData";

if (typeof window !== "undefined") {
  gsap.registerPlugin(useGSAP);
}

function HighlightedFluffBullet({
  text,
  highlights,
  isWarning,
}: {
  text: string;
  highlights: string[];
  isWarning: boolean;
}) {
  if (!highlights.length) return <span>&ldquo;{text}&rdquo;</span>;

  const escaped = highlights.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|");
  const parts = text.split(new RegExp(`(${escaped})`, "gi"));

  return (
    <span>
      &ldquo;
      {parts.map((part, i) => {
        const isMatch = highlights.some((w) => w.toLowerCase() === part.toLowerCase());
        const spanKey = `${i}-${part}`;
        if (!isMatch) return <span key={spanKey}>{part}</span>;

        if (!isWarning) {
          return (
            <span
              key={spanKey}
              className="text-flag bg-flag/10 px-1 py-0.5 rounded border border-flag/25 font-medium"
            >
              {part}
            </span>
          );
        }

        return (
          <span
            key={spanKey}
            className="bg-flag/10 text-flag px-1.5 py-0.5 rounded border border-flag/30 inline-flex items-center gap-1.5 mx-0.5"
          >
            <span className="line-through decoration-[1.5px]">{part}</span>
            <span className="text-[11px] font-mono px-1 bg-flag/15 rounded">
              unverified
            </span>
          </span>
        );
      })}
      &rdquo;
    </span>
  );
}

function StageBulletText({
  scenario,
  stage,
}: {
  scenario: DemoScenario;
  stage: number;
}) {
  if (stage >= 3) {
    return <span className="text-text font-medium">&ldquo;{scenario.proofBullet}&rdquo;</span>;
  }
  if (stage === 2) {
    return (
      <span>
        &ldquo;
        <span className="text-accent font-medium">[Source: {scenario.codeAnchor}]</span>{" "}
        Purging unverified claims and anchoring to measured {scenario.tag.toLowerCase()} proxies&rdquo;
      </span>
    );
  }
  return (
    <HighlightedFluffBullet
      text={scenario.genericBullet}
      highlights={scenario.genericHighlightWords}
      isWarning={stage === 1}
    />
  );
}

export function InteractiveRealityCheckDemo() {
  const sectionRef = useRef<HTMLElement>(null);
  const bulletBoxRef = useRef<HTMLParagraphElement>(null);
  const riskBarRef = useRef<HTMLDivElement>(null);

  const [selectedScenarioIndex, setSelectedScenarioIndex] = useState(0);
  const [currentStage, setCurrentStage] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState<0.5 | 1>(1);
  const [copied, setCopied] = useState(false);

  const scenario = DEMO_SCENARIOS[selectedScenarioIndex];

  useEffect(() => {
    if (!isPlaying) return;
    const stepDurationMs = speed === 0.5 ? 4200 : 2500;
    const interval = setInterval(() => {
      setCurrentStage((prev) => (prev + 1) % DEMO_STAGES.length);
    }, stepDurationMs);
    return () => clearInterval(interval);
  }, [isPlaying, speed, selectedScenarioIndex]);

  const riskScore =
    currentStage === 0
      ? scenario.genericRiskScore
      : currentStage === 1
        ? Math.min(98, scenario.genericRiskScore + 5)
        : currentStage === 2
          ? Math.round(scenario.genericRiskScore * 0.45)
          : 0;

  useGSAP(
    () => {
      if (riskBarRef.current) {
        gsap.to(riskBarRef.current, {
          scaleX: Math.max(0.02, riskScore / 100),
          duration: 0.35,
          ease: "power2.out",
        });
      }
      if (bulletBoxRef.current) {
        gsap.fromTo(
          bulletBoxRef.current,
          { opacity: 0.35, y: 4 },
          { opacity: 1, y: 0, duration: 0.25, ease: "power2.out" },
        );
      }
    },
    { scope: sectionRef, dependencies: [selectedScenarioIndex, currentStage, riskScore] },
  );

  const handleCopyProof = async () => {
    try {
      await navigator.clipboard.writeText(scenario.proofBullet);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // clipboard fallback
    }
  };

  const handleSelectScenario = (idx: number) => {
    setSelectedScenarioIndex(idx);
    setCurrentStage(0);
    setIsPlaying(false);
  };

  const handleSetStage = (idx: number) => {
    setCurrentStage(idx);
    setIsPlaying(false);
  };

  return (
    <section ref={sectionRef} id="reality-check" className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-2 max-w-2xl">
          <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-[-0.02em] text-text">
            Watch an unverified bullet become a proofread resume line
          </h2>
          <p className="text-sm text-text-dim font-sans">
            Step through how Proof redlines fabricated numbers and replaces them with verifiable mechanisms from the source tree.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-lg bg-surface-2 border border-border shrink-0">
          {DEMO_SCENARIOS.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              onClick={() => handleSelectScenario(idx)}
              className={`px-3 py-1.5 rounded text-xs font-mono transition-colors cursor-pointer ${
                selectedScenarioIndex === idx
                  ? "bg-surface text-text font-medium shadow-[0_1px_2px_rgba(17,19,24,0.08)]"
                  : "text-text-dim hover:text-text"
              }`}
            >
              {s.name}
            </button>
          ))}
        </div>
      </div>

      {/* Printed Resume Proof Sheet */}
      <div className="proof-sheet rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        {/* Left Margin Column: Controls & Risk Meter */}
        <div className="lg:col-span-4 bg-surface-2/50 border-b lg:border-b-0 lg:border-r border-border p-6 space-y-6 flex flex-col justify-between">
          <div className="space-y-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono text-text-muted">Proofreader controls</span>
              <div className="flex items-center gap-1 text-xs font-mono">
                <button
                  type="button"
                  onClick={() => setSpeed(0.5)}
                  className={`px-2 py-0.5 rounded cursor-pointer tabular-nums ${
                    speed === 0.5 ? "bg-surface text-text font-medium border border-border" : "text-text-muted hover:text-text"
                  }`}
                >
                  0.5x
                </button>
                <button
                  type="button"
                  onClick={() => setSpeed(1)}
                  className={`px-2 py-0.5 rounded cursor-pointer tabular-nums ${
                    speed === 1 ? "bg-surface text-text font-medium border border-border" : "text-text-muted hover:text-text"
                  }`}
                >
                  1x
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsPlaying(!isPlaying)}
                className="flex-1 flex items-center justify-center gap-1.5 h-9 px-3 rounded-lg bg-[#141D1B] text-[#FAF8F4] font-medium text-xs hover:bg-[#1F2B28] transition-colors cursor-pointer"
              >
                {isPlaying ? (
                  <>
                    <Pause className="w-3.5 h-3.5" />
                    <span>Pause</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5" />
                    <span>Play</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  setCurrentStage(0);
                  setIsPlaying(true);
                }}
                className="h-9 w-9 flex items-center justify-center rounded-lg bg-surface hover:bg-surface-2 text-text-dim hover:text-text border border-border-strong transition-colors cursor-pointer"
                title="Replay from stage 1"
              >
                <RotateCcw className="w-3.5 h-3.5 stroke-[1.5]" />
              </button>
            </div>

            {/* Risk Gauge */}
            <div className="space-y-2 pt-2 border-t border-border">
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="text-text-dim">Interview failure risk</span>
                <span
                  className={`font-medium tabular-nums ${
                    riskScore > 50 ? "text-flag" : riskScore > 0 ? "text-warn" : "text-ok"
                  }`}
                >
                  {riskScore > 50
                    ? `${riskScore}% critical`
                    : riskScore > 0
                      ? `${riskScore}% mitigating`
                      : "0% grounded"}
                </span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-surface-3 overflow-hidden">
                <div
                  ref={riskBarRef}
                  className={`h-full origin-left transition-colors ${
                    riskScore > 50 ? "bg-flag" : riskScore > 0 ? "bg-warn" : "bg-ok"
                  }`}
                  style={{ transform: `scaleX(${Math.max(0.02, riskScore / 100)})` }}
                />
              </div>
            </div>
          </div>

          {/* Stage Selector */}
          <div className="space-y-1.5">
            {DEMO_STAGES.map((stg) => {
              const isActive = currentStage === stg.index;
              const isPassed = currentStage > stg.index;
              return (
                <button
                  key={`${stg.index}-${stg.label}`}
                  type="button"
                  onClick={() => handleSetStage(stg.index)}
                  className={`w-full px-3 py-2 rounded-lg text-left transition-colors cursor-pointer border flex items-center justify-between text-xs font-mono ${
                    isActive
                      ? "bg-surface border-border-strong text-text font-medium shadow-[0_1px_2px_rgba(17,19,24,0.06)]"
                      : isPassed
                        ? "bg-transparent border-transparent text-text-dim hover:bg-surface/60"
                        : "bg-transparent border-transparent text-text-muted hover:text-text-dim"
                  }`}
                >
                  <span>{stg.label}</span>
                  {isPassed && <Check className="w-3.5 h-3.5 stroke-[1.75] text-ok" />}
                </button>
              );
            })}
          </div>
        </div>

        {/* Right Document Body: Printed Resume Excerpt */}
        <div className="lg:col-span-8 p-6 sm:p-8 flex flex-col justify-between space-y-6 bg-surface">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
            <div className="flex flex-wrap items-center gap-2.5">
              <Badge variant={DEMO_STAGES[currentStage].badgeVariant} size="sm" className="whitespace-nowrap shrink-0">
                {currentStage === 0 && <X className="w-3 h-3 stroke-[1.5]" />}
                {currentStage === 1 && <Terminal className="w-3 h-3 stroke-[1.5]" />}
                {currentStage === 2 && <Terminal className="w-3 h-3 stroke-[1.5]" />}
                {currentStage >= 3 && <ShieldCheck className="w-3 h-3 stroke-[1.5]" />}
                <span>{DEMO_STAGES[currentStage].badge}</span>
              </Badge>
              <span className="text-xs text-text-dim font-mono">
                {DEMO_STAGES[currentStage].subtitle}
              </span>
            </div>

            {currentStage >= 3 && (
              <button
                type="button"
                onClick={handleCopyProof}
                className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-mono bg-surface-2 hover:bg-surface-3 text-text border border-border transition-colors cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 stroke-[1.5] text-ok" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 stroke-[1.5]" />
                    <span>Copy bullet</span>
                  </>
                )}
              </button>
            )}
          </div>

          <div
            className={`p-6 rounded-xl border transition-colors duration-200 space-y-3 ${
              currentStage <= 1
                ? "bg-flag/[0.03] border-flag/25"
                : currentStage === 2
                  ? "bg-surface-2/60 border-border-strong"
                  : "bg-ok/[0.04] border-ok/30"
            }`}
          >
            <div className="text-xs font-mono text-text-muted flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
              <span>
                {currentStage <= 1
                  ? "Draft bullet (unverified AI output)"
                  : currentStage === 2
                    ? "AST grounding pass"
                    : "Final resume bullet (grounded)"}
              </span>
              <span className="whitespace-nowrap">{currentStage <= 1 ? "Unverified draft" : scenario.codeFile}</span>
            </div>

            <p
              ref={bulletBoxRef}
              className="font-mono text-sm sm:text-[15px] leading-relaxed text-text"
            >
              <StageBulletText scenario={scenario} stage={currentStage} />
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-text-muted pt-2 border-t border-border">
            <span>Target file: {scenario.codeFile}</span>
            <span>Code anchor: {scenario.codeAnchor}</span>
          </div>
        </div>
      </div>
    </section>
  );
}
