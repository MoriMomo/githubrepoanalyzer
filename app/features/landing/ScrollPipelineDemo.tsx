import { useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { GitBranch, Cpu, HelpCircle, ShieldCheck } from "lucide-react";
import { DecryptedText, GlareHover } from "~/components/reactbits";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger, useGSAP);
}

interface PipelineStageData {
  id: string;
  stageNum: string;
  title: string;
  description: string;
  codeSnippet: string;
  simulatedOutput: string;
  icon: typeof GitBranch;
}

const STAGES: PipelineStageData[] = [
  {
    id: "stage-01",
    stageNum: "01",
    title: "Ingest manifests",
    description:
      "Paste a README or link a GitHub repo. Proof reads package manifests via raw CDN without cloning history.",
    codeSnippet: "GET /contents/package.json",
    simulatedOutput: "200 OK — 1.4 KB manifests parsed",
    icon: GitBranch,
  },
  {
    id: "stage-02",
    stageNum: "02",
    title: "Parse signals",
    description:
      "Deterministic parsers extract concrete signals: databases, worker pools, caches, Dockerfiles, and CI workflows.",
    codeSnippet: "signals: redis/v9, pgx/v5, docker",
    simulatedOutput: "Bounded stream consumer group identified",
    icon: Cpu,
  },
  {
    id: "stage-03",
    stageNum: "03",
    title: "Truth drill",
    description:
      "Targeted questions ask about real trade-offs: failure modes, concurrency bounds, and boilerplate purges.",
    codeSnippet: "Why Redis Streams over Kafka?",
    simulatedOutput: "Atomic consumer offsets without JVM overhead",
    icon: HelpCircle,
  },
  {
    id: "stage-04",
    stageNum: "04",
    title: "Grounded synthesis",
    description:
      "Synthesizes Google X-Y-Z bullets with source-line citations, verifiable proof anchors, and defense scripts.",
    codeSnippet: "receipt: pkg/worker/pool.go#L4-L10",
    simulatedOutput: "Verified — Lineage stamped to pool.go:L4-L10",
    icon: ShieldCheck,
  },
];

export function ScrollPipelineDemo() {
  const containerRef = useRef<HTMLDivElement>(null);
  const terminalRef = useRef<HTMLDivElement>(null);
  const [activeStageIndex, setActiveStageIndex] = useState(0);
  const pct = Math.round(((activeStageIndex + 1) / STAGES.length) * 100);

  const { contextSafe } = useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.from(".pipeline-stage-card", {
          y: 18,
          opacity: 0,
          duration: 0.5,
          stagger: 0.08,
          ease: "power2.out",
          scrollTrigger: {
            trigger: containerRef.current,
            start: "top 85%",
            once: true,
          },
        });
      });
    },
    { scope: containerRef },
  );

  const selectStage = contextSafe((idx: number) => {
    setActiveStageIndex(idx);
    if (terminalRef.current) {
      gsap.fromTo(
        terminalRef.current,
        { opacity: 0.4, y: 4 },
        { opacity: 1, y: 0, duration: 0.2, ease: "power2.out" },
      );
    }
  });

  const activeStage = STAGES[activeStageIndex];

  return (
    <div ref={containerRef} className="w-full space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs font-mono">
        <span className="text-text-dim">
          Stage <span className="text-text font-medium tabular-nums">{activeStage.stageNum}</span> —{" "}
          <span className="text-accent font-medium">{activeStage.title}</span>
        </span>
        <span className="text-text-muted tabular-nums">
          {pct}% (select any stage to inspect receipt)
        </span>
      </div>

      {/* Blueprint Cobalt Progress Track */}
      <div className="h-1 w-full rounded bg-surface-3 overflow-hidden">
        <div
          className="h-full bg-accent transition-[width] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]"
          style={{ width: `${pct}%` }}
        />
      </div>

      {/* 4-Stage Row */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
        {STAGES.map((stage, idx) => {
          const isActive = activeStageIndex === idx;
          const Icon = stage.icon;

          return (
            <GlareHover
              key={stage.id}
              width="100%"
              height="100%"
              borderRadius="12px"
              background="transparent"
              borderColor="transparent"
              glareColor="#C83E2B"
              glareOpacity={0.06}
              glareSize={36}
              className="pipeline-stage-card block w-full h-full"
            >
              <button
                type="button"
                onClick={() => selectStage(idx)}
                className={`w-full h-full text-left p-5 rounded-xl border transition-colors duration-150 flex flex-col justify-between space-y-4 cursor-pointer ${
                  isActive
                    ? "bg-surface border-accent shadow-[0_6px_18px_-8px_rgba(200,62,43,0.18)]"
                    : "bg-surface/80 border-border hover:bg-surface hover:border-border-strong"
                }`}
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-xs font-mono">
                    <span
                      className={
                        isActive
                          ? "text-accent font-medium tabular-nums"
                          : "text-text-muted tabular-nums"
                      }
                    >
                      {stage.stageNum}
                    </span>
                    <Icon className="w-4 h-4 stroke-[1.5] text-text-muted" />
                  </div>
                  <h3 className="font-display font-semibold text-sm text-text">
                    {stage.title}
                  </h3>
                  <p className="text-xs text-text-dim leading-relaxed font-sans">
                    {stage.description}
                  </p>
                </div>
              </button>
            </GlareHover>
          );
        })}
      </div>

      {/* Active Spruce Receipt Output */}
      <div
        ref={terminalRef}
        className="workbench-surface rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 font-mono text-xs"
      >
        <div className="flex items-center gap-3 min-w-0">
          <span className="px-2 py-0.5 rounded bg-white/10 text-[#E5A89D] shrink-0">
            Stage {activeStage.stageNum}
          </span>
          <span className="text-[#F4F1EA] truncate">{activeStage.codeSnippet}</span>
        </div>
        <span className="text-[#7DD3B0] shrink-0">
          <DecryptedText
            key={activeStage.id}
            text={activeStage.simulatedOutput}
            animateOn="view"
            sequential
            speed={18}
          />
        </span>
      </div>
    </div>
  );
}
