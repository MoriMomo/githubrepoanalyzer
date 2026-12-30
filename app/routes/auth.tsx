import { useEffect, useState } from "react";
import { useNavigate, useLocation, Link } from "react-router";
import {
  Loader2,
  ArrowRight,
  ShieldCheck,
  KeyRound,
  AlertTriangle,
  UserCheck,
  LogOut,
  Database,
  Code2,
  Settings,
  Sparkles,
} from "lucide-react";
import { useAuthStore } from "~/lib/auth";
import { resolveNext } from "~/lib/utils";
import { Button, Card } from "~/components/ui";
import { Navbar } from "~/components/layout";

export default function AuthPage() {
  const { user, isAuthenticated, isLoading, error, clearError, login, register, logout } =
    useAuthStore();
  const navigate = useNavigate();
  const location = useLocation();

  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const rawDestination = resolveNext(location.search);
  const destination = rawDestination === "/" ? "/app" : rawDestination;

  useEffect(() => {
    if (isAuthenticated && location.search.includes("next=")) {
      navigate(destination, { replace: true });
    }
  }, [isAuthenticated, navigate, destination, location.search]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearError();
    setLocalError(null);
    setIsSubmitting(true);

    try {
      if (mode === "register") {
        await register(name.trim(), email.trim(), password);
      } else {
        await login(email.trim(), password);
      }
      navigate(destination, { replace: true });
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSignOut = async () => {
    clearError();
    setLocalError(null);
    await logout();
  };

  const activeError = localError || error;

  return (
    <div className="min-h-screen flex flex-col bg-bg text-text">
      <Navbar mode="home" />

      <main className="flex-1 flex items-center justify-center p-4 sm:p-6 py-12">
        <div className="max-w-4xl w-full grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
          {/* Left Column: Open-Core SaaS Value Proposition */}
          <div className="space-y-6 hidden md:block">
            <div className="space-y-3">
              <h1 className="font-display text-3xl font-medium tracking-tight text-text leading-tight">
                Sync repositories, scan private codebases, and defend every bullet
              </h1>
              <p className="text-sm text-text-dim leading-relaxed font-sans">
                Powered by our MIT-licensed <code className="font-mono text-accent">@proofcheck/core</code> deterministic engine plus a private cloud workspace for project history, encrypted GitHub PATs, and developer API keys.
              </p>
            </div>

            <div className="space-y-4 pt-2">
              <div className="flex items-start gap-3">
                <Database className="w-4 h-4 stroke-[1.5] text-text-muted mt-0.5 shrink-0" />
                <div>
                  <h4 className="text-xs font-medium text-text font-display">
                    Persistent cloud workspace
                  </h4>
                  <p className="text-xs text-text-dim leading-relaxed font-sans">
                    Projects, Truth Drill answers, and defense playbooks sync across devices.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <KeyRound className="w-4 h-4 stroke-[1.5] text-text-muted mt-0.5 shrink-0" />
                <div>
                  <h4 className="text-xs font-medium text-text font-display">
                    Private repos &amp; developer API
                  </h4>
                  <p className="text-xs text-text-dim leading-relaxed font-sans">
                    Store an AES-256-GCM encrypted GitHub PAT and issue <code className="font-mono">pk_live_</code> API keys for CI bullet linting.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <ShieldCheck className="w-4 h-4 stroke-[1.5] text-text-muted mt-0.5 shrink-0" />
                <div>
                  <h4 className="text-xs font-medium text-text font-display">
                    Anti-fabrication guarantee
                  </h4>
                  <p className="text-xs text-text-dim leading-relaxed font-sans">
                    Every synthesized bullet passes server-side deterministic grounding before it reaches your screen.
                  </p>
                </div>
              </div>
            </div>

            <div className="p-3 rounded-lg bg-surface border border-border flex items-center justify-between text-xs font-mono text-text-dim">
              <div className="flex items-center gap-2">
                <Code2 className="w-4 h-4 stroke-[1.5] text-text-muted" />
                <span className="tabular-nums">5 free AI syntheses included</span>
              </div>
              <Link to="/open-source" className="text-accent hover:underline">
                View MIT core &rarr;
              </Link>
            </div>
          </div>

          {/* Right Column: Auth Card */}
          <Card
            variant="default"
            padding="lg"
            className="space-y-6 relative bg-surface rounded-xl"
          >
            {isAuthenticated && user ? (
              <div className="space-y-6">
                <div className="text-center space-y-2">
                  <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-ok/10 border border-ok/30 text-ok mb-1">
                    <UserCheck className="w-6 h-6" />
                  </div>
                  <h2 className="font-display text-xl font-bold tracking-tight text-text">
                    Signed in as {user.name}
                  </h2>
                  <p className="text-xs text-text-dim font-mono">{user.email}</p>
                </div>

                <div className="p-4 rounded-lg bg-surface-2 border border-border flex items-center justify-between text-xs font-mono">
                  <div>
                    <span className="text-text-muted block text-xs">Current plan</span>
                    <span className="text-accent font-medium">{user.plan}</span>
                  </div>
                  <div className="text-right">
                    <span className="text-text-muted block text-xs">Synthesis credits</span>
                    <span className="text-text font-medium tabular-nums">
                      {user.plan === "pro" ? "Unlimited" : user.credits}
                    </span>
                  </div>
                </div>

                <div className="space-y-2.5">
                  <Button
                    type="button"
                    variant="primary"
                    size="lg"
                    onClick={() => navigate(destination)}
                    className="w-full shadow-md shadow-accent/15"
                  >
                    <span>Continue to Workspace</span>
                    <ArrowRight className="w-4 h-4" />
                  </Button>

                  <div className="grid grid-cols-2 gap-2">
                    <Link
                      to="/settings"
                      className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg border border-border bg-surface-2 hover:border-border-strong text-xs font-mono text-text-dim hover:text-text transition"
                    >
                      <Settings className="w-3.5 h-3.5" />
                      <span>Settings</span>
                    </Link>
                    <Link
                      to="/pricing"
                      className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg border border-border bg-surface-2 hover:border-border-strong text-xs font-mono text-accent transition"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>{user.plan === "pro" ? "Pro Plan" : "Upgrade"}</span>
                    </Link>
                  </div>

                  <Button
                    type="button"
                    variant="ghost"
                    size="md"
                    onClick={handleSignOut}
                    className="w-full font-mono text-xs text-text-dim hover:text-flag"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Sign Out</span>
                  </Button>
                </div>
              </div>
            ) : (
              <div className="space-y-5">
                <div className="text-center space-y-1.5">
                  <h2 className="font-display text-xl font-medium tracking-tight text-text">
                    {mode === "login" ? "Sign in to Proof" : "Create your Proof account"}
                  </h2>
                  <p className="text-xs text-text-dim font-sans">
                    {mode === "login"
                      ? "Access saved projects, credits, and API keys"
                      : "Start free with 5 AI syntheses and 3 cloud-synced projects"}
                  </p>
                </div>

                {/* Mode Tabs */}
                <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-surface-2 border border-border">
                  <button
                    type="button"
                    onClick={() => {
                      setMode("login");
                      setLocalError(null);
                    }}
                    className={`py-1.5 text-xs font-mono rounded-md transition cursor-pointer ${
                      mode === "login"
                        ? "bg-surface text-accent font-semibold border border-border shadow-xs"
                        : "text-text-dim hover:text-text"
                    }`}
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMode("register");
                      setLocalError(null);
                    }}
                    className={`py-1.5 text-xs font-mono rounded-md transition cursor-pointer ${
                      mode === "register"
                        ? "bg-surface text-accent font-semibold border border-border shadow-xs"
                        : "text-text-dim hover:text-text"
                    }`}
                  >
                    Create Account
                  </button>
                </div>

                {activeError && (
                  <div className="p-3 rounded-lg bg-flag/10 border border-flag/30 text-flag text-xs font-mono flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{activeError}</span>
                  </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-3.5">
                  {mode === "register" && (
                    <div className="space-y-1">
                      <label
                        htmlFor="auth-name"
                        className="text-[11px] font-mono text-text-dim block"
                      >
                        Full Name
                      </label>
                      <input
                        id="auth-name"
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Alex Rivera"
                        className="w-full px-3 py-2 rounded-lg bg-bg border border-border text-xs text-text placeholder:text-text-muted focus:outline-none focus:ring-1 focus:ring-accent font-sans"
                      />
                    </div>
                  )}

                  <div className="space-y-1">
                    <label
                      htmlFor="auth-email"
                      className="text-[11px] font-mono text-text-dim block"
                    >
                      Email
                    </label>
                    <input
                      id="auth-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full px-3 py-2 rounded-lg bg-bg border border-border text-xs text-text placeholder:text-text-muted focus:outline-none focus:ring-1 focus:ring-accent font-mono"
                    />
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor="auth-password"
                      className="text-[11px] font-mono text-text-dim block"
                    >
                      Password
                    </label>
                    <input
                      id="auth-password"
                      type="password"
                      required
                      minLength={8}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Minimum 8 characters"
                      className="w-full px-3 py-2 rounded-lg bg-bg border border-border text-xs text-text placeholder:text-text-muted focus:outline-none focus:ring-1 focus:ring-accent font-mono"
                    />
                  </div>

                  <Button
                    type="submit"
                    variant="primary"
                    size="lg"
                    disabled={isSubmitting || isLoading}
                    className="w-full mt-2 shadow-md shadow-accent/15"
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>
                          {mode === "login" ? "Signing in..." : "Creating account..."}
                        </span>
                      </>
                    ) : (
                      <>
                        <span>
                          {mode === "login" ? "Sign In" : "Create Free Account"}
                        </span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </Button>
                </form>

                <div className="pt-2 border-t border-border text-center">
                  <Link
                    to="/project/new"
                    className="text-[11px] font-mono text-text-dim hover:text-accent transition-colors"
                  >
                    Or continue in Guest Mode (local browser storage) &rarr;
                  </Link>
                </div>
              </div>
            )}
          </Card>
        </div>
      </main>
    </div>
  );
}
