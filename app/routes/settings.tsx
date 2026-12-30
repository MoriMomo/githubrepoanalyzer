import { useEffect, useState } from "react";
import { Link } from "react-router";
import {
  KeyRound,
  CreditCard,
  GitBranch,
  User,
  Copy,
  Trash2,
  Plus,
  Loader2,
  CheckCircle2,
  Play,
  AlertTriangle,
  Cpu,
} from "lucide-react";
import { useAuthStore } from "~/lib/auth";
import { api } from "~/lib/api";
import type {
  AiStatusResponse,
  AiTestResponse,
  ApiKeySummary,
  BillingStatusResponse,
  LlmProvider,
} from "~/types";
import { Navbar } from "~/components/layout";
import { Badge, Button, Card } from "~/components/ui";
import { toast } from "sonner";

export default function SettingsPage() {
  const { user, isAuthenticated, updateSettings, setUser } = useAuthStore();

  const [name, setName] = useState(user?.name || "");
  const [githubToken, setGithubToken] = useState("");
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  const [llmProvider, setLlmProvider] = useState<LlmProvider>(user?.llmProvider || "openai");
  const [llmApiKey, setLlmApiKey] = useState("");
  const [isSavingLlm, setIsSavingLlm] = useState(false);
  const [aiStatus, setAiStatus] = useState<AiStatusResponse | null>(null);
  const [aiTestResult, setAiTestResult] = useState<AiTestResponse | null>(null);
  const [isTestingLlm, setIsTestingLlm] = useState(false);

  const [billing, setBilling] = useState<BillingStatusResponse | null>(null);
  const [apiKeys, setApiKeys] = useState<ApiKeySummary[]>([]);
  const [newKeyName, setNewKeyName] = useState("CI Bullet Linter");
  const [revealedKey, setRevealedKey] = useState<string | null>(null);
  const [isCreatingKey, setIsCreatingKey] = useState(false);
  const [apiTestResult, setApiTestResult] = useState<string | null>(null);
  const [isTestingKey, setIsTestingKey] = useState(false);

  useEffect(() => {
    if (user?.name) setName(user.name);
    if (user?.llmProvider) setLlmProvider(user.llmProvider);
  }, [user?.name, user?.llmProvider]);

  useEffect(() => {
    if (!isAuthenticated) return;
    let cancelled = false;

    Promise.all([api.getBillingStatus(), api.listApiKeys(), api.getAiStatus()])
      .then(([b, k, ai]) => {
        if (!cancelled) {
          setBilling(b);
          setApiKeys(k.keys);
          setAiStatus(ai);
        }
      })
      .catch((err) => {
        console.error("Failed to load settings data", err);
      });

    return () => {
      cancelled = true;
    };
  }, [isAuthenticated]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingProfile(true);
    try {
      await updateSettings({
        name: name.trim() || undefined,
        githubToken: githubToken.trim() || undefined,
      });
      setGithubToken("");
      toast.success("Account settings saved");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save settings");
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleClearGithubToken = async () => {
    setIsSavingProfile(true);
    try {
      await updateSettings({ clearGithubToken: true });
      toast.success("Disconnected GitHub PAT");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to remove token");
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleSaveLlmKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!llmApiKey.trim()) {
      toast.error("Enter an API key first");
      return;
    }
    setIsSavingLlm(true);
    try {
      await updateSettings({
        llmProvider,
        llmApiKey: llmApiKey.trim(),
      });
      setLlmApiKey("");
      const nextStatus = await api.getAiStatus();
      setAiStatus(nextStatus);
      setAiTestResult(null);
      toast.success("Encrypted LLM API key saved");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save LLM key");
    } finally {
      setIsSavingLlm(false);
    }
  };

  const handleClearLlmKey = async () => {
    setIsSavingLlm(true);
    try {
      await updateSettings({ clearLlmApiKey: true });
      const nextStatus = await api.getAiStatus();
      setAiStatus(nextStatus);
      setAiTestResult(null);
      toast.success("Removed personal LLM API key");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to remove LLM key");
    } finally {
      setIsSavingLlm(false);
    }
  };

  const handleTestLlm = async () => {
    setIsTestingLlm(true);
    setAiTestResult(null);
    const modelForProvider: Record<LlmProvider, string> = {
      openai: "gpt-4o-mini",
      gemini: "gemini-2.5-flash",
      anthropic: "claude-sonnet-4-20250514",
      openrouter: "openrouter/auto",
    };
    try {
      const res = await api.testAiConnection(modelForProvider[llmProvider]);
      setAiTestResult(res);
      if (res.ok) {
        toast.success(`Live LLM verified (${res.engineMode} · ${res.latencyMs}ms)`);
      } else {
        toast.warning(res.error || "Fell back to deterministic engine");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "LLM test failed");
    } finally {
      setIsTestingLlm(false);
    }
  };

  const handleCreateKey = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsCreatingKey(true);
    try {
      const res = await api.createApiKey(newKeyName.trim() || "API Key");
      setRevealedKey(res.apiKey);
      setApiKeys((prev) => [res.key, ...prev]);
      toast.success("API key created");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to create API key");
    } finally {
      setIsCreatingKey(false);
    }
  };

  const handleDeleteKey = async (id: string) => {
    try {
      await api.deleteApiKey(id);
      setApiKeys((prev) => prev.filter((k) => k.id !== id));
      toast.success("API key revoked");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to revoke key");
    }
  };

  const handleTestRevealedKey = async () => {
    if (!revealedKey) return;
    setIsTestingKey(true);
    setApiTestResult(null);
    try {
      const res = await fetch("/api/v1/lint", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${revealedKey}`,
        },
        body: JSON.stringify({
          bullet: "Spearheaded Redis caching reducing latency by 40%",
          corpus: "Built with ioredis and Express.",
        }),
      });
      const json = await res.json();
      setApiTestResult(JSON.stringify(json, null, 2));
      toast.success(`POST /api/v1/lint returned ${res.status}`);
    } catch (err) {
      setApiTestResult(String(err));
    } finally {
      setIsTestingKey(false);
    }
  };

  const handleDowngrade = async () => {
    try {
      const res = await api.downgrade();
      setUser(res.user);
      const b = await api.getBillingStatus();
      setBilling(b);
      toast.success("Switched to Free plan");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to downgrade");
    }
  };

  if (!isAuthenticated || !user) {
    return (
      <div className="min-h-screen flex flex-col bg-bg text-text">
        <Navbar mode="app" />
        <main className="flex-1 flex items-center justify-center p-6 pt-24">
          <Card variant="default" padding="lg" className="max-w-md w-full text-center space-y-4 border-border">
            <h1 className="font-display text-xl font-bold text-text">Sign in required</h1>
            <p className="text-xs text-text-dim font-sans">
              Sign in to manage your encrypted GitHub PAT, subscription plan, and developer API keys.
            </p>
            <Link to="/login?next=/settings" className="block">
              <Button variant="primary" size="md" className="w-full">
                Sign In / Create Account
              </Button>
            </Link>
          </Card>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-bg text-text">
      <Navbar mode="app" />

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-10 space-y-6">
        <div className="flex items-center justify-between border-b border-border pb-4">
          <div>
            <h1 className="font-display text-2xl font-medium text-text">Account &amp; API settings</h1>
            <p className="text-xs text-text-dim font-mono mt-0.5">{user.email}</p>
          </div>
          <Badge variant={user.plan === "pro" ? "ok" : "accent"} size="sm">
            {user.plan} plan
          </Badge>
        </div>

        {/* Profile & Encrypted GitHub PAT */}
        <Card variant="default" padding="lg" className="space-y-4 border-border">
          <div className="flex items-center gap-2 text-sm font-display font-bold text-text">
            <User className="w-4 h-4 text-accent" />
            <span>Profile &amp; GitHub Private Repo Access</span>
          </div>

          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-[11px] font-mono text-text-dim block">Display Name</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-bg border border-border text-xs text-text font-sans focus:outline-none focus:ring-1 focus:ring-accent"
                />
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-mono text-text-dim flex items-center gap-1">
                    <GitBranch className="w-3 h-3 text-accent" />
                    <span>GitHub PAT (AES-256-GCM Encrypted)</span>
                  </label>
                  {user.hasGithubToken && (
                    <span className="text-[10px] font-mono text-ok">Connected</span>
                  )}
                </div>
                <input
                  type="password"
                  value={githubToken}
                  onChange={(e) => setGithubToken(e.target.value)}
                  placeholder={
                    user.hasGithubToken
                      ? "•••••••••••••••• (leave blank to keep)"
                      : "ghp_... (optional for private repos)"
                  }
                  className="w-full px-3 py-2 rounded-lg bg-bg border border-border text-xs text-text font-mono focus:outline-none focus:ring-1 focus:ring-accent"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              {user.hasGithubToken ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleClearGithubToken}
                  disabled={isSavingProfile}
                  className="text-flag font-mono text-xs"
                >
                  Disconnect GitHub PAT
                </Button>
              ) : (
                <span className="text-[11px] text-text-dim font-sans">
                  Used only when scanning repositories on your behalf.
                </span>
              )}

              <Button type="submit" variant="primary" size="sm" disabled={isSavingProfile}>
                {isSavingProfile ? "Saving..." : "Save Settings"}
              </Button>
            </div>
          </form>
        </Card>

        {/* LLM Provider & BYOK Configuration */}
        <Card variant="default" padding="lg" className="space-y-4 border-border">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-display font-semibold text-text">
              <Cpu className="w-4 h-4 text-accent" />
              <span>LLM Engine &amp; Personal API Key (BYOK)</span>
            </div>
            <Badge
              variant={aiStatus?.activeSource === "deterministic" ? "neutral" : "ok"}
              size="sm"
            >
              {aiStatus?.activeSource === "user_key"
                ? `BYOK (${user.llmProvider || "active"})`
                : aiStatus?.activeSource === "server_env"
                  ? `Server (${aiStatus.configuredProviders.join(", ")})`
                  : "Deterministic fallback"}
            </Badge>
          </div>

          <p className="text-xs text-text-dim font-sans">
            Connect your own OpenAI, Gemini, Anthropic, or OpenRouter key (AES-256-GCM encrypted) to run live LLM synthesis, or rely on the deterministic parser when offline.
          </p>

          <form onSubmit={handleSaveLlmKey} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] font-mono text-text-dim block">Provider</label>
                <select
                  value={llmProvider}
                  onChange={(e) => setLlmProvider(e.target.value as LlmProvider)}
                  className="w-full px-3 py-2 rounded-lg bg-bg border border-border text-xs text-text font-mono focus:outline-none focus:ring-1 focus:ring-accent"
                >
                  <option value="openai">OpenAI (gpt-4o-mini)</option>
                  <option value="gemini">Google Gemini (2.5 Flash)</option>
                  <option value="anthropic">Anthropic (Claude Sonnet 4)</option>
                  <option value="openrouter">OpenRouter (Auto)</option>
                </select>
              </div>

              <div className="sm:col-span-2 space-y-1">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-mono text-text-dim">
                    API Key (AES-256-GCM Encrypted)
                  </label>
                  {user.hasLlmApiKey && (
                    <span className="text-[10px] font-mono text-ok">Connected</span>
                  )}
                </div>
                <input
                  type="password"
                  value={llmApiKey}
                  onChange={(e) => setLlmApiKey(e.target.value)}
                  placeholder={
                    user.hasLlmApiKey
                      ? "•••••••••••••••• (leave blank to keep)"
                      : "sk-... / AIza... / sk-or-..."
                  }
                  className="w-full px-3 py-2 rounded-lg bg-bg border border-border text-xs text-text font-mono focus:outline-none focus:ring-1 focus:ring-accent"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={handleTestLlm}
                  disabled={isTestingLlm}
                >
                  {isTestingLlm ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Play className="w-3.5 h-3.5" />
                  )}
                  <span>Test LLM Connection</span>
                </Button>
                {user.hasLlmApiKey && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={handleClearLlmKey}
                    disabled={isSavingLlm}
                    className="text-flag font-mono text-xs"
                  >
                    Remove Key
                  </Button>
                )}
              </div>

              <Button type="submit" variant="primary" size="sm" disabled={isSavingLlm}>
                {isSavingLlm ? "Saving..." : "Save LLM Key"}
              </Button>
            </div>
          </form>

          {aiTestResult && (
            <div
              className={`p-3 rounded-lg border text-xs font-mono ${
                aiTestResult.ok
                  ? "bg-ok/10 border-ok/30 text-ok"
                  : "bg-warn/10 border-warn/30 text-warn"
              }`}
            >
              {aiTestResult.ok
                ? `Connected to ${aiTestResult.engineMode} (${aiTestResult.model}) in ${aiTestResult.latencyMs}ms.`
                : `Fallback (${aiTestResult.engineMode}): ${aiTestResult.error || "No active provider"}`}
            </div>
          )}
        </Card>

        {/* Plan & Billing */}
        <Card variant="default" padding="lg" className="space-y-4 border-border">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-display font-bold text-text">
              <CreditCard className="w-4 h-4 text-accent" />
              <span>Plan, Credits &amp; Billing History</span>
            </div>
            <div className="flex items-center gap-2">
              {user.plan === "free" ? (
                <Link to="/pricing">
                  <Button variant="primary" size="sm">Upgrade to Pro</Button>
                </Link>
              ) : (
                <Button variant="secondary" size="sm" onClick={handleDowngrade}>
                  Downgrade to Free
                </Button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs font-mono">
            <div className="p-3 rounded-lg bg-surface-2 border border-border">
              <span className="text-text-muted block text-xs">Synthesis credits</span>
              <span className="text-text font-medium text-sm tabular-nums">
                {user.plan === "pro" ? "Unlimited" : user.credits}
              </span>
            </div>
            <div className="p-3 rounded-lg bg-surface-2 border border-border">
              <span className="text-text-muted block text-xs">Saved projects</span>
              <span className="text-text font-medium text-sm tabular-nums">
                {billing?.projectCount ?? user.projectCount} /{" "}
                {user.limits.maxProjects ?? "Unlimited"}
              </span>
            </div>
            <div className="p-3 rounded-lg bg-surface-2 border border-border">
              <span className="text-text-muted block text-xs">Checkout mode</span>
              <span className="text-accent font-medium text-sm">
                {billing?.stripeConfigured ? "Stripe Live" : "Local Sandbox"}
              </span>
            </div>
          </div>

          {billing && billing.billingHistory.length > 0 && (
            <div className="space-y-2 pt-2">
              <span className="text-xs font-mono text-text-muted">Recent billing events</span>
              <div className="divide-y divide-border rounded-lg border border-border bg-bg text-xs font-mono">
                {billing.billingHistory.map((ev) => (
                  <div key={ev.id} className="p-3 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 stroke-[1.5] text-ok" />
                      <span className="text-text">{ev.eventType}</span>
                      <Badge variant="neutral" size="sm">{ev.provider}</Badge>
                    </div>
                    <span className="text-text-dim tabular-nums">
                      ${(ev.amountCents / 100).toFixed(2)} · {ev.plan}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </Card>

        {/* Developer API Keys */}
        <Card variant="default" padding="lg" className="space-y-4 border-border">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-display font-bold text-text">
              <KeyRound className="w-4 h-4 text-accent" />
              <span>Developer API Keys ({apiKeys.length}/{user.limits.maxApiKeys})</span>
            </div>
            <span className="text-[11px] font-mono text-text-dim">POST /api/v1/lint</span>
          </div>

          <form onSubmit={handleCreateKey} className="flex gap-2">
            <input
              type="text"
              value={newKeyName}
              onChange={(e) => setNewKeyName(e.target.value)}
              placeholder="Key name (e.g. GitHub Actions CI)"
              className="flex-1 px-3 py-2 rounded-lg bg-bg border border-border text-xs font-mono text-text focus:outline-none focus:ring-1 focus:ring-accent"
            />
            <Button type="submit" variant="primary" size="sm" disabled={isCreatingKey}>
              {isCreatingKey ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Plus className="w-3.5 h-3.5" />
              )}
              <span>Create Key</span>
            </Button>
          </form>

          {revealedKey && (
            <div className="p-3.5 rounded-lg bg-ok/10 border border-ok/30 space-y-2.5 text-xs font-mono">
              <div className="flex items-center justify-between">
                <span className="text-ok font-semibold">New API Key (copy now — shown once)</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(revealedKey);
                      toast.success("Copied API key");
                    }}
                    className="text-accent hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <Copy className="w-3 h-3" />
                    <span>Copy</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleTestRevealedKey}
                    disabled={isTestingKey}
                    className="text-ok hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <Play className="w-3 h-3" />
                    <span>{isTestingKey ? "Testing..." : "Test API Key Live"}</span>
                  </button>
                </div>
              </div>
              <div className="p-2 rounded bg-bg border border-border text-text break-all">
                {revealedKey}
              </div>
              {apiTestResult && (
                <pre className="p-3 rounded-lg bg-[#111318] border border-border text-xs font-mono text-[#6ee7b7] overflow-x-auto max-h-48">
                  {apiTestResult}
                </pre>
              )}
            </div>
          )}

          {apiKeys.length > 0 && (
            <div className="divide-y divide-border rounded-lg border border-border bg-bg text-xs font-mono">
              {apiKeys.map((k) => (
                <div key={k.id} className="p-2.5 flex items-center justify-between">
                  <div>
                    <span className="text-text font-semibold">{k.name}</span>
                    <span className="text-text-dim ml-2">{k.keyPrefix}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteKey(k.id)}
                    className="text-text-dim hover:text-flag p-1 cursor-pointer"
                    title="Revoke key"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="pt-2 border-t border-border flex items-center justify-between text-xs">
            <span className="text-text-dim font-sans">Need to purge all saved projects?</span>
            <Link to="/wipe" className="text-flag hover:underline font-mono flex items-center gap-1">
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>Danger Zone: Wipe Data</span>
            </Link>
          </div>
        </Card>
      </main>
    </div>
  );
}
