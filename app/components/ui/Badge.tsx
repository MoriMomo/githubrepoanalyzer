import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "~/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-[4px] font-mono tracking-normal transition-colors select-none font-medium",
  {
    variants: {
      variant: {
        default: "bg-surface-2 text-text border border-border",
        accent: "bg-accent/10 text-accent border border-accent/25",
        ok: "bg-ok/10 text-ok border border-ok/25",
        warn: "bg-warn/10 text-warn border border-warn/25",
        flag: "bg-flag/10 text-flag border border-flag/25",
        info: "bg-info/10 text-info border border-info/25",
        neutral: "bg-surface-2 text-text-dim border border-border",
      },
      size: {
        sm: "px-2 py-0.5 text-[11px]",
        md: "px-2.5 py-1 text-xs",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "sm",
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, size, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant, size, className }))} {...props} />
  );
}
