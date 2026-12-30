import { useState, useMemo } from "react";
import {
  Scale,
  AlertOctagon,
  CheckCircle2,
} from "lucide-react";
import { auditBulletRisk } from "~/lib/grounding";
import type { Bullet } from "~/types";
import { Badge, Card } from "~/components/ui";
import { InlineLinterView } from "./InlineLinterView";

export interface BulletAuditorProps {
  groundedCorpus: string;
  recommendedBullets: Bullet[];
  className?: string;
}

export function BulletAuditor({
  groundedCorpus,
  recommendedBullets,
  className = "",
}: BulletAuditorProps) {
  const [candidateBullet, setCandidateBullet] = useState(
    "Spearheaded database optimization with Redis caching, increasing query speeds by 40% and handling 10k requests/sec.",
  );

  // Derived state: re-evaluated automatically whenever candidateBullet or groundedCorpus updates
  const report = useMemo(() => {
    return candidateBullet.trim()
      ? auditBulletRisk(candidateBullet, groundedCorpus)
      : null;
  }, [candidateBullet, groundedCorpus]);

  const handleAudit = (text: string) => {
    setCandidateBullet(text);
  };

  return (
    <div className={`relative w-full max-w-4xl lg:max-w-5xl mx-auto ${className}`}>
      <Card variant="default" padding="lg" className="relative space-y-5">
        <div className="border-b border-border pb-4 space-y-1.5">
          <div className="flex items-center gap-2">
            <span className="p-1.5 rounded-lg bg-warn/10 text-warn border border-warn/25">
              <Scale className="w-4 h-4 stroke-[1.5]" />
            </span>
            <h3 className="font-display font-semibold text-sm tracking-tight text-text">
              Interview risk auditor (before vs. after)
            </h3>
            <Badge variant="warn" size="sm">
              Live diagnostic
            </Badge>
          </div>
          <p className="text-xs text-text-dim font-sans leading-relaxed">
            Paste an existing bullet you previously wrote or generated. Proof evaluates why senior interviewers challenge it and contrasts it with a defensible alternative.
          </p>
        </div>

        {/* Input */}
        <div className="space-y-2">
          <label className="block text-xs font-semibold text-text">
            Audit Candidate Resume Bullet:
          </label>
          <textarea
            value={candidateBullet}
            onChange={(e) => handleAudit(e.target.value)}
            placeholder="Paste an existing resume bullet here to audit its interview defensibility..."
            className="w-full h-22 p-3.5 rounded-lg bg-bg border border-border text-xs font-mono text-text placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-accent focus:border-transparent transition resize-none leading-relaxed"
          />
        </div>

        {/* Audit Report */}
        {report && (
          <div className="space-y-3.5">
            {/* Inline Linter View */}
            <InlineLinterView
              text={candidateBullet}
              fluffHits={report.fluffHits}
              ungroundedHits={report.ungroundedHits}
            />

            <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-lg bg-surface-2/70 border border-border">
              <div className="flex items-center gap-2">
                <span className="text-xs text-text-dim font-mono font-medium">
                  Risk assessment:
                </span>
                <Badge
                  variant={
                    report.riskLevel === "CRITICAL"
                      ? "flag"
                      : report.riskLevel === "MODERATE"
                        ? "warn"
                        : "ok"
                  }
                  size="sm"
                >
                  {report.riskLevel}
                </Badge>
              </div>

              <div className="flex items-center gap-3 text-xs font-mono text-text-dim tabular-nums">
                <span>Fluff words: <span className="text-flag font-medium">{report.fluffHits.length}</span></span>
                <span>Ungrounded metrics: <span className="text-warn font-medium">{report.ungroundedHits.length}</span></span>
              </div>
            </div>

            <p className="text-xs text-text leading-relaxed bg-bg p-3.5 rounded-lg border border-border font-sans">
              {report.diagnosis}
            </p>

            {/* Side-by-side comparison with a recommended bullet */}
            {recommendedBullets.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 pt-1">
                <div className="p-4 rounded-lg bg-flag/[0.04] border border-flag/25 space-y-2">
                  <span className="text-xs font-medium text-flag flex items-center gap-1.5 font-sans">
                    <AlertOctagon className="w-3.5 h-3.5 stroke-[1.5]" />
                    Vulnerable (generic claim)
                  </span>
                  <p className="text-xs text-text leading-relaxed font-sans">
                    &ldquo;{candidateBullet}&rdquo;
                  </p>
                  <div className="text-xs text-flag pt-2 font-sans leading-relaxed border-t border-flag/20">
                    Challenge: &ldquo;How did you measure that metric? Show your benchmark harness.&rdquo;
                  </div>
                </div>

                <div className="p-4 rounded-lg bg-ok/[0.04] border border-ok/25 space-y-2">
                  <span className="text-xs font-medium text-ok flex items-center gap-1.5 font-sans">
                    <CheckCircle2 className="w-3.5 h-3.5 stroke-[1.5]" />
                    Defensible (Proof replacement)
                  </span>
                  <p className="text-xs text-text leading-relaxed font-sans font-medium">
                    {recommendedBullets[0].text}
                  </p>
                  <div className="text-xs text-ok pt-2 font-sans leading-relaxed border-t border-ok/20">
                    Defense: &ldquo;{recommendedBullets[0].defense.script}&rdquo;
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </Card>
    </div>
  );
}
