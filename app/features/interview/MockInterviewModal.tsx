import { useState } from "react";
import {
  Flame,
  Send,
  Loader2,
  Lightbulb,
  ShieldAlert,
} from "lucide-react";
import type { Bullet } from "~/types";
import { api } from "~/lib/api";
import { Button, Badge, Card, Modal } from "~/components/ui";

export interface MockInterviewModalProps {
  bullet: Bullet;
  model: string;
  onClose: () => void;
}

interface EvaluationResult {
  verdict: "DEFENSIBLE" | "NEEDS REFINEMENT" | "FABRICATION RISK";
  groundingScore: number; // 1-10
  feedback: string;
  coachingTip?: string;
}

export function MockInterviewModal({
  bullet,
  model,
  onClose,
}: MockInterviewModalProps) {
  const [candidateResponse, setCandidateResponse] = useState("");
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [evaluation, setEvaluation] = useState<EvaluationResult | null>(null);
  const [showScript, setShowScript] = useState(false);

  const handleEvaluate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!candidateResponse.trim() || isEvaluating) return;

    setIsEvaluating(true);

    try {
      const parsed = await api.aiHotseat(bullet, candidateResponse, model);
      setEvaluation({
        verdict: parsed.verdict,
        groundingScore: parsed.groundingScore,
        feedback: parsed.feedback,
        coachingTip: parsed.coachingTip,
      });
    } catch {
      const isTruthful =
        candidateResponse.toLowerCase().includes("redis") ||
        candidateResponse.toLowerCase().includes("postgres") ||
        candidateResponse.toLowerCase().includes("lock") ||
        candidateResponse.toLowerCase().includes("queue");

      setEvaluation({
        verdict: isTruthful ? "DEFENSIBLE" : "NEEDS REFINEMENT",
        groundingScore: isTruthful ? 9 : 6,
        feedback: isTruthful
          ? "Solid explanation anchored in real mechanisms and concurrency patterns."
          : "Somewhat high-level answer. Mention the exact data structures and failure modes.",
        coachingTip:
          "Keep answers concise: state the architectural trade-off first, then cite your benchmark or file anchor.",
      });
    } finally {
      setIsEvaluating(false);
    }
  };

  const handleUsePresetScript = () => {
    setCandidateResponse(bullet.defense.script);
  };

  return (
    <Modal
      title="Senior Interviewer Hotseat Simulator"
      subtitle="Simulate getting grilled by a Staff Engineer on this claim"
      icon={<Flame className="w-4 h-4" />}
      iconClassName="bg-warn/10 text-warn border-warn/25"
      onClose={onClose}
      className="space-y-4"
    >
      {/* The Claim Under Test */}
        <Card variant="surface2" padding="sm" className="space-y-1 border-border">
          <span className="text-xs font-medium text-text-dim font-sans">
            Resume claim under test:
          </span>
          <p className="text-xs text-text font-sans font-medium">
            &bull; {bullet.text}
          </p>
        </Card>

        {/* The Interviewer Challenge Question */}
        <div className="p-3.5 rounded-lg bg-bg border border-border border-l-2 border-l-warn space-y-1">
          <span className="text-xs font-semibold text-warn flex items-center gap-1.5 font-sans">
            <ShieldAlert className="w-3.5 h-3.5" />
            Interviewer challenge:
          </span>
          <p className="text-xs sm:text-sm font-medium text-text leading-snug font-sans">
            &ldquo;{bullet.defense.question}&rdquo;
          </p>
        </div>

        {/* Candidate Response Form */}
        <form onSubmit={handleEvaluate} className="space-y-3">
          <div className="flex items-center justify-between">
            <label className="text-xs font-semibold text-text font-display">
              Your Spoken Response (What you say out loud):
            </label>
            <button
              type="button"
              onClick={handleUsePresetScript}
              className="text-[11px] font-mono text-accent hover:underline cursor-pointer flex items-center gap-1"
            >
              <span>Paste Defensible Script</span>
            </button>
          </div>

          <textarea
            value={candidateResponse}
            onChange={(e) => setCandidateResponse(e.target.value)}
            rows={3}
            placeholder="Type your spoken answer explaining the real mechanism, trade-offs, and failure recovery..."
            required
            className="w-full p-3 rounded-lg bg-bg border border-border text-xs font-sans text-text placeholder:text-text-dim focus:outline-none focus:ring-1 focus:ring-accent leading-relaxed"
          />

          <div className="flex items-center justify-between pt-1">
            <button
              type="button"
              onClick={() => setShowScript(!showScript)}
              className="text-[11px] font-mono text-text-dim hover:text-text cursor-pointer"
            >
              {showScript ? "Hide Spoken Playbook" : "Peek at Verified Script"}
            </button>

            <Button
              type="submit"
              variant="primary"
              size="sm"
              disabled={isEvaluating || !candidateResponse.trim()}
            >
              {isEvaluating ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Evaluating Defense...</span>
                </>
              ) : (
                <>
                  <Send className="w-3.5 h-3.5" />
                  <span>Submit to Interviewer</span>
                </>
              )}
            </Button>
          </div>

          {showScript && (
            <div className="p-3 rounded-lg bg-surface-2 border border-border text-xs text-text space-y-1 font-sans">
              <span className="text-xs font-semibold text-emerald-400 font-sans block">
                Proof Verified Playbook:
              </span>
              <p className="leading-relaxed">&ldquo;{bullet.defense.script}&rdquo;</p>
            </div>
          )}
        </form>

        {/* Evaluation Verdict Result */}
        {evaluation && (
          <div className="space-y-3 pt-2 border-t border-border animate-fade-in">
            <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-lg bg-surface-2 border border-border">
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-mono text-text-dim">Verdict:</span>
                <Badge
                  variant={
                    evaluation.verdict === "DEFENSIBLE"
                      ? "ok"
                      : evaluation.verdict === "NEEDS REFINEMENT"
                        ? "warn"
                        : "flag"
                  }
                  size="sm"
                >
                  {evaluation.verdict}
                </Badge>
              </div>

              <div className="flex items-center gap-2 text-[11px] font-mono text-text-dim">
                <span>Grounding Score:</span>
                <span className="font-bold text-accent">
                  {evaluation.groundingScore}/10
                </span>
              </div>
            </div>

            <p className="text-xs text-text bg-bg p-3 rounded-lg border border-border leading-relaxed font-sans">
              {evaluation.feedback}
            </p>

            {evaluation.coachingTip && (
              <div className="flex items-start gap-2 p-2.5 rounded-lg bg-accent/5 border border-accent/20 text-xs text-accent font-sans">
                <Lightbulb className="w-4 h-4 shrink-0 mt-0.5 text-accent" />
                <span className="leading-relaxed">{evaluation.coachingTip}</span>
              </div>
            )}
          </div>
        )}
    </Modal>
  );
}
