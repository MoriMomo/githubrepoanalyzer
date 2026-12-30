import { Link, useNavigate } from "react-router";
import { Plus, ChevronDown, Check } from "lucide-react";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { useAuthStore } from "~/lib/auth";
import { CommandMenu } from "./CommandMenu";
import { AVAILABLE_MODELS } from "~/lib/prompts";

export interface NavbarProps {
  mode?: "home" | "app" | "project";
  projectMeta?: {
    projectId: string;
    phase: string;
    selectedModel?: string;
    onSelectModel?: (model: string) => void;
    onExport?: () => void;
    onReset?: () => void;
  };
}

function ProofMark() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <path
        d="M8 4H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h3"
        stroke="#141D1B"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <path
        d="M16 4h3a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-3"
        stroke="#141D1B"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <circle cx="12" cy="12" r="2.75" fill="#C83E2B" />
    </svg>
  );
}

export function Navbar({ mode = "home", projectMeta }: NavbarProps) {
  const { user, isAuthenticated } = useAuthStore();
  const navigate = useNavigate();

  const handleCreateNewProject = () => {
    navigate("/project/new");
  };

  return (
    <header className="sticky top-0 z-40 w-full h-16 border-b border-border bg-bg/90 backdrop-blur-md">
      <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-6">
        <div className="flex items-center gap-8">
          <Link
            to={mode === "home" ? "/" : "/app"}
            className="flex items-center gap-2 text-text hover:opacity-80 transition-opacity"
          >
            <ProofMark />
            <span className="font-display font-semibold text-base tracking-tight text-text">
              Proof
            </span>
          </Link>

          {mode === "home" && (
            <nav className="hidden md:flex items-center gap-6 text-sm text-text-dim font-sans">
              <a
                href="/#reality-check"
                className="hover:text-text transition-colors whitespace-nowrap"
              >
                Proof sheet
              </a>
              <a
                href="/#pipeline"
                className="hover:text-text transition-colors whitespace-nowrap"
              >
                How it works
              </a>
              <Link
                to="/open-source"
                className="hover:text-text transition-colors"
              >
                Open source
              </Link>
              <Link
                to="/pricing"
                className="hover:text-text transition-colors"
              >
                Pricing
              </Link>
            </nav>
          )}

          {mode === "app" && (
            <nav className="hidden sm:flex items-center gap-6 text-sm text-text-dim font-sans">
              <Link to="/app" className="text-text font-medium hover:text-text transition-colors">
                Projects
              </Link>
              <Link
                to="/project/new"
                className="hover:text-text transition-colors"
              >
                New audit
              </Link>
              <Link
                to="/open-source"
                className="hover:text-text transition-colors"
              >
                Open source
              </Link>
              <Link
                to="/pricing"
                className="hover:text-text transition-colors"
              >
                Pricing
              </Link>
              {isAuthenticated && (
                <Link
                  to="/settings"
                  className="hover:text-text transition-colors"
                >
                  Settings
                </Link>
              )}
            </nav>
          )}

          {mode === "project" && (
            <div className="hidden md:flex items-center gap-2 text-xs text-text-dim font-mono">
              <Link to="/app" className="hover:text-text transition-colors">
                Projects
              </Link>
              <span className="text-text-muted">/</span>
              <span className="text-text font-medium">
                {projectMeta?.phase === "input"
                  ? "Ingest"
                  : projectMeta?.phase === "analysis"
                    ? "Signals"
                    : projectMeta?.phase === "drill"
                      ? "Truth drill"
                      : "Playbook"}
              </span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <CommandMenu />

          {mode === "home" && (
            <>
              {isAuthenticated ? (
                <div className="flex items-center gap-3">
                  {user && (
                    <Link
                      to="/settings"
                      className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-[4px] border border-border bg-surface text-xs font-mono text-text-dim hover:text-text transition-colors"
                    >
                      {user.plan}
                    </Link>
                  )}
                  <Link
                    to="/app"
                    className="h-9 px-4 rounded-lg bg-[#111318] text-white font-medium text-xs hover:bg-[#232834] transition-colors flex items-center"
                  >
                    Open workspace
                  </Link>
                </div>
              ) : (
                <div className="flex items-center gap-3">
                  <Link
                    to="/login"
                    className="text-xs font-medium text-text-dim hover:text-text transition-colors px-2 py-1 hidden sm:inline"
                  >
                    Sign in
                  </Link>
                  <Link
                    to="/project/new"
                    className="h-9 px-4 rounded-lg bg-[#111318] text-white font-medium text-xs hover:bg-[#232834] transition-colors flex items-center"
                  >
                    Audit a repository
                  </Link>
                </div>
              )}
            </>
          )}

          {mode === "app" && (
            <button
              type="button"
              onClick={handleCreateNewProject}
              className="h-9 px-4 rounded-lg bg-[#141D1B] text-[#FAF8F4] font-medium text-xs hover:bg-[#1F2B28] transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 stroke-[1.75]" />
              <span>New audit</span>
            </button>
          )}

          {mode === "project" && (
            <div className="flex items-center gap-2">
              {projectMeta?.selectedModel && (
                <DropdownMenu.Root>
                  <DropdownMenu.Trigger asChild>
                    <button
                      type="button"
                      className="hidden lg:inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg border border-border bg-surface-2 hover:bg-surface-3 hover:border-border-strong text-xs font-mono text-text-dim hover:text-text transition-colors cursor-pointer whitespace-nowrap shrink-0"
                      aria-label="Select AI model"
                    >
                      <span>
                        {AVAILABLE_MODELS.find((m) => m.id === projectMeta.selectedModel)?.name ||
                          projectMeta.selectedModel}
                      </span>
                      <ChevronDown className="w-3.5 h-3.5 text-text-muted shrink-0" />
                    </button>
                  </DropdownMenu.Trigger>
                  <DropdownMenu.Portal>
                    <DropdownMenu.Content
                      align="end"
                      sideOffset={6}
                      className="z-50 min-w-56 rounded-lg border border-border-strong bg-surface p-1 text-text shadow-lg font-mono text-xs"
                    >
                      {AVAILABLE_MODELS.map((m) => {
                        const isSelected = m.id === projectMeta.selectedModel;
                        return (
                          <DropdownMenu.Item
                            key={m.id}
                            onClick={() => projectMeta.onSelectModel?.(m.id)}
                            className="flex items-center justify-between gap-3 px-2.5 py-1.5 rounded-md cursor-pointer hover:bg-surface-2 focus:bg-surface-2 outline-none transition-colors"
                          >
                            <span className={isSelected ? "font-medium text-text" : "text-text-dim"}>
                              {m.name}
                            </span>
                            {isSelected && <Check className="w-3.5 h-3.5 text-accent shrink-0" />}
                          </DropdownMenu.Item>
                        );
                      })}
                    </DropdownMenu.Content>
                  </DropdownMenu.Portal>
                </DropdownMenu.Root>
              )}
              {projectMeta?.onReset && (
                <button
                  type="button"
                  onClick={projectMeta.onReset}
                  className="text-xs text-text-dim hover:text-text transition-colors px-2 py-1 font-mono hidden sm:inline cursor-pointer"
                >
                  Reset
                </button>
              )}
              <Link
                to="/app"
                className="h-9 px-4 rounded-lg bg-[#111318] text-white font-medium text-xs hover:bg-[#232834] transition-colors flex items-center"
              >
                Workspace
              </Link>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
