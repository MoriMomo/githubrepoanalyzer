import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "~/lib/utils";

const cardVariants = cva(
  "rounded-xl transition-[background-color,border-color,box-shadow] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] relative",
  {
    variants: {
      variant: {
        default: "bg-surface border border-border text-text shadow-[0_1px_2px_rgba(17,19,24,0.04)]",
        surface2: "bg-surface-2/70 border border-border text-text",
        surface3: "bg-surface-3 border border-border-strong text-text",
        interactive:
          "bg-surface border border-border hover:border-border-strong hover:shadow-[0_6px_20px_-8px_rgba(17,19,24,0.12)] text-text cursor-pointer",
      },
      padding: {
        none: "p-0",
        sm: "p-3",
        md: "p-5",
        lg: "p-6",
      },
    },
    defaultVariants: {
      variant: "default",
      padding: "md",
    },
  },
);

export interface CardProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof cardVariants> {}

export const Card = React.forwardRef<HTMLDivElement, CardProps>(
  ({ className, variant, padding, ...props }, ref) => {
    return (
      <div
        ref={ref}
        className={cn(cardVariants({ variant, padding, className }))}
        {...props}
      />
    );
  },
);
Card.displayName = "Card";
