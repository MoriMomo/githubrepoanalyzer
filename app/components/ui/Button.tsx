import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "~/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-xs font-medium transition-[background-color,border-color,color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer disabled:pointer-events-none disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg select-none",
  {
    variants: {
      variant: {
        default:
          "bg-[#141D1B] text-[#FAF8F4] hover:bg-[#1F2B28] active:scale-[0.98] shadow-[inset_0_1px_0_rgba(255,255,255,0.10)]",
        primary:
          "bg-[#141D1B] text-[#FAF8F4] hover:bg-[#1F2B28] active:scale-[0.98] shadow-[inset_0_1px_0_rgba(255,255,255,0.10)]",
        secondary:
          "bg-surface text-text border border-border-strong hover:bg-surface-2 active:scale-[0.98]",
        ghost:
          "text-text-dim hover:text-text hover:bg-surface-2 active:bg-surface-3",
        destructive:
          "bg-flag/10 text-flag border border-flag/25 hover:bg-flag/15 active:scale-[0.98]",
        outline:
          "border border-border-strong text-text bg-transparent hover:bg-surface-2 active:scale-[0.98]",
        link:
          "text-accent underline-offset-4 hover:underline p-0 h-auto",
      },
      size: {
        default: "h-9 px-4 text-xs font-medium",
        sm: "h-8 px-3 text-xs font-medium",
        md: "h-9 px-4 text-xs font-medium",
        lg: "h-11 px-5 text-sm font-medium",
        icon: "h-9 w-9 p-0",
      },
    },
    defaultVariants: {
      variant: "secondary",
      size: "md",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        ref={ref}
        className={cn(buttonVariants({ variant, size, className }))}
        {...props}
      />
    );
  },
);
Button.displayName = "Button";
