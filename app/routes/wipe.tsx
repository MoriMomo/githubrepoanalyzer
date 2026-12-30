import { useState, useEffect } from "react";
import { Link } from "react-router";
import { AlertTriangle, Trash2, ArrowLeft, Loader2, CheckCircle2 } from "lucide-react";
import { useAuthStore } from "~/lib/auth";
import { SessionStorageAdapter } from "~/lib/storage";
import { Button, Badge, Card } from "~/components/ui";
import { Navbar } from "~/components/layout";

export default function WipePage() {
  const { isAuthenticated, refreshUser } = useAuthStore();
  const [sessionCount, setSessionCount] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [isWiping, setIsWiping] = useState(false);
  const [wipeReport, setWipeReport] = useState<string | null>(null);

  useEffect(() => {
    let isCancelled = false;

    async function loadCount() {
      try {
        const list = await SessionStorageAdapter.listSessions(isAuthenticated);
        if (!isCancelled) setSessionCount(list.length);
      } catch (err) {
        if (!isCancelled) console.error("Failed to count sessions", err);
      } finally {
        if (!isCancelled) setIsLoading(false);
      }
    }

    loadCount();
    return () => {
      isCancelled = true;
    };
  }, [isAuthenticated]);

  const handleWipe = async () => {
    setIsWiping(true);
    setWipeReport(null);

    try {
      const purged = await SessionStorageAdapter.wipeAllSessions(isAuthenticated);
      if (isAuthenticated) {
        await refreshUser();
      }
      setWipeReport(
        `Reset complete. Purged ${purged} saved ${purged === 1 ? "project" : "projects"} from ${isAuthenticated ? "cloud & browser storage" : "local browser storage"}.`,
      );
      setSessionCount(0);
    } catch (err) {
      setWipeReport(`Wipe encountered an error: ${String(err)}`);
    } finally {
      setIsWiping(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-bg text-text">
      <Navbar mode="app" />

      <main className="flex-1 flex items-center justify-center p-4 sm:p-6 py-12">
        <Card
          variant="default"
          padding="lg"
          className="max-w-md w-full space-y-5 rounded-xl"
        >
          <div className="space-y-2">
            <Badge variant="flag" size="sm">
              <AlertTriangle className="w-3 h-3 stroke-[1.5]" />
              <span>Danger zone</span>
            </Badge>
            <h1 className="font-display text-xl sm:text-2xl font-medium text-text">
              Reset Proof project data
            </h1>
            <p className="text-xs text-text-dim leading-relaxed font-sans">
              This operation permanently wipes all saved project sessions and cached Truth Drill answers from{" "}
              {isAuthenticated ? "your cloud database and browser" : "this browser"}.
            </p>
          </div>

          <Card variant="surface2" padding="md" className="space-y-2 text-xs">
            <div className="flex justify-between items-center text-text">
              <span>Detected saved projects</span>
              <span className="font-mono font-medium text-flag tabular-nums">
                {isLoading ? "Counting..." : sessionCount}
              </span>
            </div>
            <p className="text-text-dim text-[11px] leading-relaxed">
              This action cannot be undone. All resume bullets and interview defense scripts will be permanently purged.
            </p>
          </Card>

          {wipeReport && (
            <div className="p-3 rounded-lg bg-ok/10 border border-ok/30 text-ok text-xs font-mono flex items-center gap-2 animate-fade-in">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{wipeReport}</span>
            </div>
          )}

          <div className="flex items-center justify-between pt-2 border-t border-border">
            <Link
              to="/app"
              className="text-xs text-text-dim hover:text-text font-mono transition-colors flex items-center gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Return to App</span>
            </Link>

            <Button
              type="button"
              variant="destructive"
              size="md"
              onClick={handleWipe}
              disabled={isWiping || isLoading || sessionCount === 0}
            >
              {isWiping ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Purging...</span>
                </>
              ) : (
                <>
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Confirm &amp; Purge</span>
                </>
              )}
            </Button>
          </div>
        </Card>
      </main>
    </div>
  );
}
