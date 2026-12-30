import { useState, useEffect, useCallback, useRef } from "react";
import { useParams, useLocation, Link } from "react-router";
import {
  ShieldCheck,
  AlertTriangle,
  Loader2,
  Copy,
  CheckCircle2,
  ChevronDown,
} from "lucide-react";
import { useAuthStore } from "~/lib/auth";
import { api, ApiError } from "~/lib/api";
import { parseSource } from "~/lib/parse";
import { MODEL } from "~/lib/prompts";
import { enforceGrounding } from "~/lib/grounding";
import {
  generateSimulationClaims,
  generateSimulationBullets,
} from "~/lib/fallback";
import { formatErrorMessage } from "~/lib/utils";
import { SessionStorageAdapter } from "~/lib/storage";
import { SourceInput, StackBadges } from "~/features/scanner";
import { TruthDrill, BulletCard, BulletAuditor } from "~/features/audit";
import { ExportDropdown, Button, Badge, Card, Panel, MotionView, Tooltip } from "~/components/ui";
import { Navbar } from "~/components/layout";
import { toast } from "sonner";
import type {
  ProjectSession,
  SignalSet,
  Claim,
  TruthDrillQuestion,
  Bullet,
  SessionPhase,
} from "~/types";
function triggerDownload(content: string, filename: string, type: string) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export default function ProjectPage() {
  const params = useParams();
  const location = useLocation();
  const { user, isAuthenticated, refreshUser } = useAuthStore();

  const projectId = params.id || "new";
  const initialRepoUrl = new URLSearchParams(location.search).get("repo") || undefined;

  const [phase, setPhase] = useState<SessionPhase>("input");
  const [selectedModel, setSelectedModel] = useState<string>(MODEL);
  const [engineMode, setEngineMode] = useState<string>("deterministic");
  const [upgradeRequired, setUpgradeRequired] = useState<string | null>(null);
  const [sourceType, setSourceType] = useState<"paste" | "github" | "file">("paste");
  const [sourceRef, setSourceRef] = useState<string>("Pasted Project");
  const [signals, setSignals] = useState<SignalSet | null>(null);
  const [claims, setClaims] = useState<Claim[]>([]);
  const [drillQuestions, setDrillQuestions] = useState<TruthDrillQuestion[]>([]);
  const [drillAnswers, setDrillAnswers] = useState<Record<string, string>>({});
  const [bullets, setBullets] = useState<Bullet[]>([]);

  const [isLoading, setIsLoading] = useState(false);
  const [loadingMessage, setLoadingMessage] = useState("");
  const [statusError, setStatusError] = useState<string | null>(null);
  const [rawPastedSource, setRawPastedSource] = useState("");

  // Compute grounded corpus for live anti-fabrication audits
  const activeSource = signals?.rawSource || rawPastedSource;
  const groundedCorpus =
    activeSource + " " + Object.values(drillAnswers).join(" ");

  const createdAtRef = useRef<number>(Date.now());
  const versionRef = useRef<number>(1);

  // Restore session from local-first storage (localStorage + Puter KV)
  useEffect(() => {
    let isCancelled = false;

    async function loadSavedSession() {
      if (projectId === "new") return;

      try {
        const session = await SessionStorageAdapter.getSession(
          projectId,
          isAuthenticated,
        );
        if (session && !isCancelled) {
          if (session.createdAt) createdAtRef.current = session.createdAt;
          if (session.version) versionRef.current = session.version;
          setPhase(session.phase);
          setSignals(session.signals);
          setClaims(session.claims || []);
          setDrillQuestions(session.drillQuestions || []);
          setDrillAnswers(session.drillAnswers || {});
          setBullets(session.bullets || []);
          setSourceType(session.sourceType || "paste");
          setSourceRef(session.sourceRef || "Project");
          if (session.modelUsed) setSelectedModel(session.modelUsed);
        }
      } catch (err) {
        if (!isCancelled) {
          console.error("Failed to restore session from storage", err);
        }
      }
    }

    loadSavedSession();
    return () => {
      isCancelled = true;
    };
  }, [projectId, isAuthenticated]);

  const persistSession = useCallback(
    async (updates: Partial<ProjectSession> = {}) => {
      versionRef.current += 1;

      const sessionData: ProjectSession = {
        id: projectId,
        phase: updates.phase || phase,
        sourceType: updates.sourceType || sourceType,
        sourceRef: updates.sourceRef || sourceRef,
        signals: updates.signals || signals || parseSource(""),
        claims: updates.claims || claims,
        drillQuestions: updates.drillQuestions || drillQuestions,
        drillAnswers: updates.drillAnswers || drillAnswers,
        bullets: updates.bullets || bullets,
        modelUsed: updates.modelUsed || selectedModel,
        createdAt: updates.createdAt || createdAtRef.current,
        updatedAt: Date.now(),
        version: updates.version || versionRef.current,
      };

      try {
        await SessionStorageAdapter.saveSession(sessionData, isAuthenticated);
      } catch (err) {
        if (err instanceof ApiError && err.status === 402) {
          setUpgradeRequired(err.message);
          toast.error(err.message);
        } else {
          console.error("Failed to persist session to storage", err);
        }
      }
    },
    [
      isAuthenticated,
      projectId,
      phase,
      sourceType,
      sourceRef,
      signals,
      claims,
      drillQuestions,
      drillAnswers,
      bullets,
      selectedModel,
    ],
  );

  // STEP 1: Source Ingested -> Deterministic Parse -> AI Claim Structuring (Stage 1)
  const handleScanSource = async (
    rawText: string,
    newSourceType: "paste" | "github" | "file" = "paste",
    newSourceRef: string = "Project Source",
  ) => {
    setStatusError(null);
    setRawPastedSource(rawText);
    setSourceType(newSourceType);
    setSourceRef(newSourceRef);

    // 1. Deterministic parse (pure, instant, zero AI)
    const extractedSignals = parseSource(rawText);
    setSignals(extractedSignals);
    setPhase("analysis");
    setIsLoading(true);
    setLoadingMessage(
      `Structuring candidate claims with ${selectedModel}...`,
    );

    try {
      let resolvedClaims: Claim[] = [];
      let resolvedQuestions: TruthDrillQuestion[] = [];

      try {
        const res = await api.aiStage1(extractedSignals, selectedModel);
        if (res.claims && res.claims.length > 0) {
          resolvedClaims = res.claims;
          resolvedQuestions = res.questions || [];
          setEngineMode(res.engineMode);
        }
      } catch (aiErr) {
        console.warn("Backend Stage 1 unavailable, using local deterministic fallback", aiErr);
      }

      // If AI didn't return or was offline, generate deterministic simulated claims
      if (resolvedClaims.length === 0) {
        const sim = generateSimulationClaims(extractedSignals);
        resolvedClaims = sim.claims;
        resolvedQuestions = sim.questions;
      }

      setClaims(resolvedClaims);
      setDrillQuestions(resolvedQuestions);

      if (resolvedQuestions.length > 0) {
        setPhase("drill");
        await persistSession({
          signals: extractedSignals,
          claims: resolvedClaims,
          drillQuestions: resolvedQuestions,
          sourceType: newSourceType,
          sourceRef: newSourceRef,
          phase: "drill",
          modelUsed: selectedModel,
        });
      } else {
        await handleSynthesize(resolvedClaims, {}, extractedSignals);
      }
    } catch (err) {
      console.error("Stage 1 analysis failed", err);
      setStatusError(
        `AI structuring encountered an issue: ${formatErrorMessage(err)}. You can retry or verify your input.`,
      );
      setPhase("input");
    } finally {
      setIsLoading(false);
      setLoadingMessage("");
    }
  };

  // STEP 3 & 4: Truth Drill answers submitted -> Stage 2 synthesis -> Grounding validation
  const handleSynthesize = async (
    targetClaims: Claim[],
    answers: Record<string, string>,
    targetSignals?: SignalSet,
  ) => {
    setStatusError(null);
    setIsLoading(true);
    setLoadingMessage(
      "Synthesizing Google X-Y-Z bullets and running anti-fabrication validation...",
    );

    const activeSignals = targetSignals || signals || parseSource(rawPastedSource);
    setDrillAnswers(answers);

    try {
      let generatedBullets: Bullet[] = [];

      try {
        const res = await api.aiStage2(
          activeSignals,
          targetClaims,
          answers,
          selectedModel,
        );
        if (Array.isArray(res.bullets) && res.bullets.length > 0) {
          generatedBullets = res.bullets;
          setEngineMode(res.engineMode);
          if (isAuthenticated) {
            refreshUser().catch(() => {});
          }
        }
      } catch (aiErr) {
        if (aiErr instanceof ApiError && aiErr.status === 402) {
          setUpgradeRequired(aiErr.message);
          setStatusError(aiErr.message);
          return;
        }
        console.warn("Backend Stage 2 unavailable, using local simulation", aiErr);
      }

      // If AI was offline or returned empty, generate simulated bullets
      if (generatedBullets.length === 0) {
        generatedBullets = generateSimulationBullets(activeSignals, targetClaims, answers);
      }

      // 4. Deterministic Anti-Fabrication Pass (ARCHITECTURE.md §8)
      const currentCorpus =
        activeSignals.rawSource + " " + Object.values(answers).join(" ");
      const validatedBullets = enforceGrounding(generatedBullets, currentCorpus);

      setBullets(validatedBullets);
      setPhase("output");

      await persistSession({
        signals: activeSignals,
        claims: targetClaims,
        drillAnswers: answers,
        bullets: validatedBullets,
        phase: "output",
        modelUsed: selectedModel,
      });
    } catch (err) {
      console.error("Stage 2 synthesis failed", err);
      setStatusError(`Bullet synthesis failed: ${formatErrorMessage(err)}`);
    } finally {
      setIsLoading(false);
      setLoadingMessage("");
    }
  };

  const handleUpdateBullet = (index: number, updated: Bullet) => {
    const nextBullets = [...bullets];
    nextBullets[index] = updated;
    setBullets(nextBullets);
    persistSession({ bullets: nextBullets });
  };

  const handleStartOver = () => {
    if (confirm("Reset current project workspace and begin a new scan?")) {
      setPhase("input");
      setSignals(null);
      setClaims([]);
      setDrillQuestions([]);
      setDrillAnswers({});
      setBullets([]);
      setRawPastedSource("");
      setStatusError(null);
    }
  };

  // One-Click Export Handlers
  const handleExportText = () => {
    const textOutput = bullets
      .map((b) => `• [${b.category.toUpperCase()}] ${b.text}`)
      .join("\n\n");

    triggerDownload(textOutput, `proof-${projectId}-bullets.txt`, "text/plain;charset=utf-8");
  };

  const handleExportLatex = () => {
    const latexLines = [
      "% Proof Generated Defensible Resume Bullets (Overleaf / Jake's Resume format)",
      "\\resumeItemListStart",
      ...bullets.map(
        (b) =>
          `  \\resumeItem{${b.text.replace(/%/g, "\\%").replace(/&/g, "\\&").replace(/_/g, "\\_")}}`,
      ),
      "\\resumeItemListEnd",
    ].join("\n");

    triggerDownload(latexLines, `proof-${projectId}-bullets.tex`, "text/x-tex;charset=utf-8");
  };

  const handleExportMarkdown = () => {
    const mdLines = [
      `# Resume Bullets — ${sourceRef}`,
      "",
      ...bullets.map((b) => `- **${b.category.toUpperCase()}**: ${b.text}`),
      "",
      "## Interview Defense Playbook",
      ...bullets.map(
        (b) =>
          `### ${b.category.toUpperCase()}\n- **Question:** "${b.defense.question}"\n- **Defense Script:** "${b.defense.script}"${
            b.defense.codeProof ? `\n- **Code Proof Anchor:** \`${b.defense.codeProof}\`` : ""
          }${
            b.defense.tradeOffRationale ? `\n- **Trade-off Rationale:** ${b.defense.tradeOffRationale}` : ""
          }\n- **Traceability:** ${b.grounding.join(", ")}`,
      ),
    ].join("\n\n");

    triggerDownload(mdLines, `proof-${projectId}-bullets.md`, "text/markdown;charset=utf-8");
  };

  const handleExportJson = () => {
    const payload = {
      projectId,
      sourceType,
      sourceRef,
      modelUsed: selectedModel,
      bullets,
      signals,
      drillAnswers,
      exportedAt: new Date().toISOString(),
    };

    triggerDownload(
      JSON.stringify(payload, null, 2),
      `proof-${projectId}-export.json`,
      "application/json;charset=utf-8",
    );
  };

  return (
    <div className="min-h-screen flex flex-col bg-bg text-text">
      {/* Top Floating Pure Notch Navbar */}
      <Navbar
        mode="project"
        projectMeta={{
          projectId,
          phase,
          selectedModel,
          onSelectModel: (m) => {
            setSelectedModel(m);
            persistSession({ modelUsed: m });
          },
          onReset: handleStartOver,
        }}
      />

      {/* Horizontal Phase Stepper Bar */}
      <div className="border-b border-border bg-bg/95 backdrop-blur-sm sticky top-16 z-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2.5 flex items-center justify-between text-xs font-mono">
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            {/* Step 1: Ingest */}
            <Tooltip content="Ingest architecture via README, package manifests, file dropzone, or GitHub CDN" side="bottom">
              <div
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] whitespace-nowrap shrink-0 transition-colors ${
                  phase === "input"
                    ? "bg-accent/15 border border-accent/40 text-accent font-semibold"
                    : signals
                      ? "text-ok bg-ok/10 border border-ok/20"
                      : "text-text-dim bg-surface-2/40 border border-border"
                }`}
              >
                <span className="font-bold">
                  {signals ? "✓" : "1."}
                </span>
                <span>Ingest</span>
              </div>
            </Tooltip>

            <span className="text-border text-[11px]">/</span>

            {/* Step 2: Signals */}
            <Tooltip content="Deterministic AST regex parsing & candidate claim extraction" side="bottom">
              <div
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-xs whitespace-nowrap shrink-0 transition-colors ${
                  phase === "analysis"
                    ? "bg-accent/15 border border-accent/30 text-accent font-medium"
                    : signals
                      ? "text-ok bg-ok/10 border border-ok/20"
                      : "text-text-dim bg-surface-2/40 border border-border"
                }`}
              >
                <span className="font-bold">
                  {signals ? "✓" : "2."}
                </span>
                <span>Signals & Claims</span>
              </div>
            </Tooltip>

            <span className="text-border text-[11px]">/</span>

            {/* Step 3: Truth Drill */}
            <Tooltip content="Interactive interview cross-examination to uncover real implementation details" side="bottom">
              <div
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-xs whitespace-nowrap shrink-0 transition-colors ${
                  phase === "drill"
                    ? "bg-warn/15 border border-warn/30 text-warn font-medium"
                    : phase === "output"
                      ? "text-ok bg-ok/10 border border-ok/20"
                      : "text-text-dim bg-surface-2/40 border border-border"
                }`}
              >
                <span className="font-bold">
                  {phase === "output" ? "✓" : "3."}
                </span>
                <span>Truth Drill</span>
              </div>
            </Tooltip>

            <span className="text-border text-[11px]">/</span>

            {/* Step 4: Output */}
            <Tooltip content="Audited Google X-Y-Z bullets and spoken defense scripts" side="bottom">
              <div
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] whitespace-nowrap shrink-0 transition-colors ${
                  phase === "output"
                    ? "bg-accent/15 border border-accent/40 text-accent font-semibold"
                    : "text-text-dim bg-surface-2/40 border border-border"
                }`}
              >
                <span className="font-bold">4.</span>
                <span>Defense Playbook</span>
              </div>
            </Tooltip>
          </div>

          <div className="flex items-center gap-2 text-[11px] text-text-dim hidden md:flex font-mono">
            <span className="text-text-muted">Target:</span>
            <span className="text-text font-medium truncate max-w-xs">{sourceRef}</span>
          </div>
        </div>
      </div>

      {/* Status Bar / Error Banner */}
      {(statusError || upgradeRequired) && (
        <div className="bg-flag/10 border-b border-flag/30 px-6 py-2.5 text-xs text-flag flex flex-wrap items-center justify-between gap-3 animate-fade-in font-mono">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{upgradeRequired || statusError}</span>
          </div>
          <div className="flex items-center gap-3">
            {upgradeRequired && (
              <Link
                to="/pricing"
                className="px-2.5 py-1 rounded bg-accent text-black font-semibold hover:bg-accent-dim hover:text-white transition"
              >
                Upgrade to Pro &rarr;
              </Link>
            )}
            <button
              onClick={() => {
                setStatusError(null);
                setUpgradeRequired(null);
              }}
              className="text-flag hover:opacity-80 p-1 cursor-pointer font-bold"
            >
              &times;
            </button>
          </div>
        </div>
      )}

      {/* Main Split-Screen Layout */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* LEFT COLUMN: Input, Badges, or Source Traceability */}
        <div className="lg:col-span-5 space-y-5 lg:sticky lg:top-28 lg:self-start">
          {phase === "input" ? (
            <SourceInput
              onScan={handleScanSource}
              isLoading={isLoading}
              initialRepoUrl={initialRepoUrl}
            />
          ) : (
            <div className="space-y-4">
              {/* Stack Badges Card */}
              {signals && (
                <Panel
                  title="Verifiable Signals"
                  subtitle={`${sourceRef} (${sourceType})`}
                  badge={
                    <Badge variant="ok" size="sm">
                      <CheckCircle2 className="w-3 h-3" />
                      <span>AST Parse OK</span>
                    </Badge>
                  }
                >
                  <StackBadges signals={signals} />
                </Panel>
              )}

              {/* Declared Features / Traceability Panel */}
              {signals && signals.declaredFeatures.length > 0 && (
                <Panel title="Extracted Capabilities">
                  <ul className="space-y-2 text-xs text-text font-sans">
                    {signals.declaredFeatures.map((feat, idx) => (
                      <li key={`${feat.slice(0, 24)}-${idx}`} className="flex items-start gap-2">
                        <span className="text-accent font-bold mr-1">&bull;</span>
                        <span className="leading-relaxed">{feat}</span>
                      </li>
                    ))}
                  </ul>
                </Panel>
              )}

              {/* Collapsible Raw Source Viewer for Truth Audit */}
              {signals?.rawSource && (
                <details className="rounded-lg border border-border bg-surface p-3.5 text-xs group shadow-xs">
                  <summary className="font-mono text-[11px] text-text-dim cursor-pointer hover:text-text list-none flex items-center justify-between select-none">
                    <span className="font-medium">Inspect Raw Source (Audit Trail)</span>
                    <ChevronDown className="w-3.5 h-3.5 transition-transform group-open:rotate-180" />
                  </summary>
                  <pre className="mt-3 p-3.5 bg-[#141D1B] rounded-lg text-xs font-mono text-[#F4F1EA] overflow-x-auto max-h-60 leading-normal border border-border">
                    {signals.rawSource}
                  </pre>
                </details>
              )}
            </div>
          )}
        </div>

        {/* RIGHT COLUMN: Pipeline Progress, Truth Drill, or Final Bullets */}
        <div className="lg:col-span-7 space-y-5">
          {isLoading ? (
            <div className="h-96 rounded-xl bg-surface border border-border flex flex-col items-center justify-center p-8 text-center space-y-4 shadow-xs">
              <div className="relative">
                <Loader2 className="w-8 h-8 text-accent animate-spin" />
              </div>
              <div className="space-y-1.5">
                <h3 className="font-display font-bold text-sm tracking-tight text-text">
                  Grounding Pipeline Active
                </h3>
                <p className="text-xs text-text-dim max-w-sm font-mono text-[11px] leading-relaxed">
                  {loadingMessage || "Processing architecture signals..."}
                </p>
              </div>
            </div>
          ) : phase === "input" ? (
            /* Explainer Panel for Input Phase */
            <div className="rounded-xl border border-border bg-surface p-6 sm:p-7 space-y-6 shadow-xs">
              <div className="space-y-2">
                <Badge variant="accent" size="sm">
                  <ShieldCheck className="w-3 h-3" />
                  <span>The Anti-Fabrication Guarantee</span>
                </Badge>
                <h1 className="font-display font-medium text-xl sm:text-2xl text-text tracking-tight">
                  Why Other AI Resume Checkers Fail You
                </h1>
                <p className="text-xs text-text-dim leading-relaxed font-sans">
                  Generic tools invent metrics like <span className="text-flag font-mono font-medium">&ldquo;improved query efficiency by 40%&rdquo;</span> for candidates who never ran a benchmark. In technical interviews, senior engineers ask: <span className="text-warn italic font-medium">&ldquo;How did you measure that 40%? What profiling tool did you use?&rdquo;</span> — and candidates freeze.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <Card variant="surface2" padding="md" className="space-y-1.5 border-border">
                  <span className="text-xs font-bold text-accent font-mono">
                    01. Extraction
                  </span>
                  <p className="text-[11px] text-text-dim font-sans leading-relaxed">
                    We parse concrete dependencies (Redis, Postgres, Docker, CI) directly from manifests or GitHub CDN.
                  </p>
                </Card>
                <Card variant="surface2" padding="md" className="space-y-1.5 border-border">
                  <span className="text-xs font-bold text-warn font-mono">
                    02. Truth Drill
                  </span>
                  <p className="text-[11px] text-text-dim font-sans leading-relaxed">
                    2–3 targeted questions uncover the exact mechanisms you genuinely implemented.
                  </p>
                </Card>
                <Card variant="surface2" padding="md" className="space-y-1.5 border-border">
                  <span className="text-xs font-bold text-ok font-mono">
                    03. Defense Playbook
                  </span>
                  <p className="text-[11px] text-text-dim font-sans leading-relaxed">
                    Every Google X-Y-Z bullet includes a ready-to-speak interview defense answer.
                  </p>
                </Card>
              </div>

              <div className="p-4 rounded-lg bg-surface-2 border border-border text-xs text-text-dim space-y-1">
                <span className="font-bold text-text font-mono text-[11px]">
                  Deterministic Safety Pass (Zero Hallucination):
                </span>
                <p className="font-sans leading-relaxed text-[11px]">
                  Even if an underlying AI model outputs an ungrounded metric, our validator strips it and flags the omission before you copy or export the bullet.
                </p>
              </div>
            </div>
          ) : phase === "drill" ? (
            /* Truth Drill Phase with Motion */
            <MotionView animationKey="drill" className="space-y-4">
              <h1 className="font-display font-medium text-xl text-text tracking-tight">
                Truth Drill Cross-Examination
              </h1>
              <TruthDrill
                questions={drillQuestions}
                claims={claims}
                onSubmit={(answers) => handleSynthesize(claims, answers)}
                isLoading={isLoading}
              />
            </MotionView>
          ) : phase === "output" ? (
            /* Output Phase with Motion */
            <MotionView animationKey="output" className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-surface border border-border rounded-xl p-5">
                <div>
                  <h1 className="font-display font-medium text-base tracking-tight text-text">
                    Grounded resume bullets &amp; defense playbook
                  </h1>
                  <p className="text-xs text-text-dim font-mono tabular-nums">
                    Audited with {selectedModel} ({engineMode}) in Google X-Y-Z standard
                    {isAuthenticated && user && user.plan === "free" && (
                      <> · {user.credits} credits left</>
                    )}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    onClick={() => {
                      const allText = bullets.map((b) => `• ${b.text}`).join("\n\n");
                      navigator.clipboard.writeText(allText);
                      toast.success(`Copied all ${bullets.length} bullets to clipboard`);
                    }}
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy All</span>
                  </Button>
                  <ExportDropdown
                    onExportLatex={handleExportLatex}
                    onExportMarkdown={handleExportMarkdown}
                    onExportText={handleExportText}
                    onExportJson={handleExportJson}
                  />
                </div>
              </div>

              <div className="space-y-4">
                {bullets.map((bullet, idx) => (
                  <div key={`${bullet.category}-${bullet.text.slice(0, 32)}-${idx}`} className="bullet-card-item">
                    <BulletCard
                      bullet={bullet}
                      claims={claims}
                      drillAnswers={drillAnswers}
                      activeModel={selectedModel}
                      groundedCorpus={groundedCorpus}
                      onUpdateBullet={(updated) => handleUpdateBullet(idx, updated)}
                    />
                  </div>
                ))}
              </div>

              {/* Existing Bullet Auditor (Before vs After) */}
              <BulletAuditor
                groundedCorpus={groundedCorpus}
                recommendedBullets={bullets}
              />
            </MotionView>
          ) : null}
        </div>
      </main>
    </div>
  );
}
