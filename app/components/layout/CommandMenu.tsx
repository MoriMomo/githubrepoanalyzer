import * as React from "react";
import { Command } from "cmdk";
import { useNavigate } from "react-router";
import {
  Search,
  FileText,
  Copy,
  Terminal,
  Cpu,
  Trash2,
  FolderKanban,
  ShieldCheck,
  Download,
  CreditCard,
} from "lucide-react";
import { toast } from "sonner";

export interface CommandMenuProps {
  onExport?: (format: "latex" | "markdown" | "txt" | "json") => void;
  onCopyAll?: () => void;
  onMockInterview?: () => void;
  selectedModel?: string;
  onSelectModel?: (model: string) => void;
}

export function CommandMenu({
  onExport,
  onCopyAll,
  onMockInterview,
  selectedModel = "gpt-5-mini",
  onSelectModel,
}: CommandMenuProps) {
  const [open, setOpen] = React.useState(false);
  const navigate = useNavigate();

  React.useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if ((e.key === "k" || e.key === "K") && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen((prev) => !prev);
      }
    };

    document.addEventListener("keydown", down);
    return () => document.removeEventListener("keydown", down);
  }, []);

  const runCommand = (command: () => void) => {
    command();
    setOpen(false);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="hidden sm:flex items-center gap-2 h-9 px-3 text-xs rounded-lg border border-border bg-surface hover:bg-surface-2 hover:border-border-strong text-text-dim hover:text-text transition-colors cursor-pointer"
        aria-label="Open command palette"
      >
        <Search className="w-3.5 h-3.5 stroke-[1.5] text-text-muted" />
        <span>Search</span>
        <kbd className="ml-1 font-mono text-[11px] bg-surface-2 px-1.5 py-0.5 rounded border border-border text-text-muted">
          ⌘K
        </kbd>
      </button>

      <Command.Dialog
        open={open}
        onOpenChange={setOpen}
        label="Proof command palette"
        className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-lg bg-surface border border-border-strong rounded-xl shadow-2xl p-0 overflow-hidden z-50"
      >
        <div className="flex items-center px-4 border-b border-border bg-surface">
          <Search className="w-4 h-4 stroke-[1.5] text-text-muted mr-2.5 shrink-0" />
          <Command.Input
            placeholder="Type a command"
            className="w-full h-11 bg-transparent text-sm text-text placeholder:text-text-muted focus:outline-none font-sans"
          />
          <kbd className="text-[11px] font-mono text-text-muted bg-surface-2 px-1.5 py-0.5 rounded border border-border shrink-0">
            ESC
          </kbd>
        </div>

        <Command.List className="max-h-72 overflow-y-auto p-2 space-y-1 font-sans text-xs">
          <Command.Empty className="py-6 text-center text-text-muted text-xs">
            No matching commands
          </Command.Empty>

          <Command.Group heading="Navigation" className="text-xs font-medium text-text-muted px-2 py-1">
            <Command.Item
              onSelect={() => runCommand(() => navigate("/app"))}
              className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-text cursor-pointer hover:bg-surface-2 aria-selected:bg-surface-2 transition-colors"
            >
              <FolderKanban className="w-4 h-4 stroke-[1.5] text-text-muted" />
              <span>Projects</span>
            </Command.Item>
            <Command.Item
              onSelect={() => runCommand(() => navigate("/project/new"))}
              className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-text cursor-pointer hover:bg-surface-2 aria-selected:bg-surface-2 transition-colors"
            >
              <Terminal className="w-4 h-4 stroke-[1.5] text-text-muted" />
              <span>New audit</span>
            </Command.Item>
            <Command.Item
              onSelect={() => runCommand(() => navigate("/open-source"))}
              className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-text cursor-pointer hover:bg-surface-2 aria-selected:bg-surface-2 transition-colors"
            >
              <Terminal className="w-4 h-4 stroke-[1.5] text-text-muted" />
              <span>Open-source core &amp; CLI</span>
            </Command.Item>
            <Command.Item
              onSelect={() => runCommand(() => navigate("/pricing"))}
              className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-text cursor-pointer hover:bg-surface-2 aria-selected:bg-surface-2 transition-colors"
            >
              <CreditCard className="w-4 h-4 stroke-[1.5] text-text-muted" />
              <span>Pricing &amp; plans</span>
            </Command.Item>
            <Command.Item
              onSelect={() => runCommand(() => navigate("/settings"))}
              className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-text cursor-pointer hover:bg-surface-2 aria-selected:bg-surface-2 transition-colors"
            >
              <Cpu className="w-4 h-4 stroke-[1.5] text-text-muted" />
              <span>Settings &amp; API keys</span>
            </Command.Item>
            <Command.Item
              onSelect={() => runCommand(() => navigate("/"))}
              className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-text cursor-pointer hover:bg-surface-2 aria-selected:bg-surface-2 transition-colors"
            >
              <ShieldCheck className="w-4 h-4 stroke-[1.5] text-text-muted" />
              <span>Home</span>
            </Command.Item>
          </Command.Group>

          {onCopyAll && (
            <Command.Group heading="Audit actions" className="text-xs font-medium text-text-muted px-2 py-1">
              <Command.Item
                onSelect={() => runCommand(onCopyAll)}
                className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-text cursor-pointer hover:bg-surface-2 aria-selected:bg-surface-2 transition-colors"
              >
                <Copy className="w-4 h-4 stroke-[1.5] text-text-muted" />
                <span>Copy all bullets</span>
              </Command.Item>
              {onMockInterview && (
                <Command.Item
                  onSelect={() => runCommand(onMockInterview)}
                  className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-text cursor-pointer hover:bg-surface-2 aria-selected:bg-surface-2 transition-colors"
                >
                  <ShieldCheck className="w-4 h-4 stroke-[1.5] text-text-muted" />
                  <span>Start mock interview</span>
                </Command.Item>
              )}
            </Command.Group>
          )}

          {onExport && (
            <Command.Group heading="Export" className="text-xs font-medium text-text-muted px-2 py-1">
              <Command.Item
                onSelect={() => runCommand(() => onExport("latex"))}
                className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-text cursor-pointer hover:bg-surface-2 aria-selected:bg-surface-2 transition-colors"
              >
                <Download className="w-4 h-4 stroke-[1.5] text-text-muted" />
                <span>Export as LaTeX (\resumeItem)</span>
              </Command.Item>
              <Command.Item
                onSelect={() => runCommand(() => onExport("markdown"))}
                className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-text cursor-pointer hover:bg-surface-2 aria-selected:bg-surface-2 transition-colors"
              >
                <FileText className="w-4 h-4 stroke-[1.5] text-text-muted" />
                <span>Export as Markdown</span>
              </Command.Item>
              <Command.Item
                onSelect={() => runCommand(() => onExport("json"))}
                className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-text cursor-pointer hover:bg-surface-2 aria-selected:bg-surface-2 transition-colors"
              >
                <Download className="w-4 h-4 stroke-[1.5] text-text-muted" />
                <span>Export as JSON</span>
              </Command.Item>
            </Command.Group>
          )}

          {onSelectModel && (
            <Command.Group heading="Model" className="text-xs font-medium text-text-muted px-2 py-1">
              <Command.Item
                onSelect={() =>
                  runCommand(() => {
                    onSelectModel("gpt-5-mini");
                    toast.success("Switched model to GPT-5 Mini");
                  })
                }
                className="flex items-center justify-between px-2.5 py-2 rounded-lg text-text cursor-pointer hover:bg-surface-2 aria-selected:bg-surface-2 transition-colors"
              >
                <div className="flex items-center gap-2.5">
                  <Cpu className="w-4 h-4 stroke-[1.5] text-text-muted" />
                  <span>GPT-5 Mini</span>
                </div>
                {selectedModel === "gpt-5-mini" && (
                  <span className="text-xs text-accent font-mono">Active</span>
                )}
              </Command.Item>
              <Command.Item
                onSelect={() =>
                  runCommand(() => {
                    onSelectModel("claude-haiku-5-5");
                    toast.success("Switched model to Claude Haiku 5.5");
                  })
                }
                className="flex items-center justify-between px-2.5 py-2 rounded-lg text-text cursor-pointer hover:bg-surface-2 aria-selected:bg-surface-2 transition-colors"
              >
                <div className="flex items-center gap-2.5">
                  <Cpu className="w-4 h-4 stroke-[1.5] text-text-muted" />
                  <span>Claude Haiku 5.5</span>
                </div>
                {selectedModel === "claude-haiku-5-5" && (
                  <span className="text-xs text-accent font-mono">Active</span>
                )}
              </Command.Item>
            </Command.Group>
          )}

          <Command.Group heading="Data" className="text-xs font-medium text-text-muted px-2 py-1">
            <Command.Item
              onSelect={() => runCommand(() => navigate("/wipe"))}
              className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-flag cursor-pointer hover:bg-flag/10 aria-selected:bg-flag/10 transition-colors"
            >
              <Trash2 className="w-4 h-4 stroke-[1.5] text-flag" />
              <span>Reset project data</span>
            </Command.Item>
          </Command.Group>
        </Command.List>

        <div className="px-4 py-2 border-t border-border bg-surface-2/60 flex items-center justify-between text-xs text-text-muted font-mono">
          <span>↑ ↓ to navigate, Enter to select</span>
          <span>Proof</span>
        </div>
      </Command.Dialog>
    </>
  );
}
