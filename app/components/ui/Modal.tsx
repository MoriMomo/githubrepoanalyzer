import { useEffect, type ReactNode } from "react";
import { X } from "lucide-react";
import { cn } from "~/lib/utils";

export interface ModalProps {
  title: string;
  subtitle?: string;
  icon?: ReactNode;
  iconClassName?: string;
  onClose: () => void;
  className?: string;
  children: ReactNode;
}

export function Modal({
  title,
  subtitle,
  icon,
  iconClassName,
  onClose,
  className,
  children,
}: ModalProps) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fade-in">
      <div
        className={cn(
          "bg-surface border border-border rounded-xl max-w-2xl w-full p-5 sm:p-6 shadow-2xl relative max-h-[90vh] overflow-y-auto glow-card top-highlight",
          className,
        )}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border pb-3.5">
          <div className="flex items-center gap-2.5">
            {icon && (
              <span className={cn("p-1 rounded-md border", iconClassName)}>
                {icon}
              </span>
            )}
            <div>
              <h3 className="font-display font-bold text-sm tracking-tight text-text">
                {title}
              </h3>
              {subtitle && (
                <p className="text-[10px] font-mono text-text-dim">{subtitle}</p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="text-text-dim hover:text-text p-1.5 rounded-md hover:bg-surface-2 transition cursor-pointer"
            title="Close modal (Esc)"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {children}
      </div>
    </div>
  );
}
