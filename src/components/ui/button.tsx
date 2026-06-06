import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center whitespace-nowrap rounded-full font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--color-ring-focus)] disabled:pointer-events-none disabled:opacity-50 active:scale-[0.98]",
  {
    variants: {
      variant: {
        // Hot orange CTA — the brand stamp
        default:
          "bg-[var(--primary)] text-[var(--on-primary)] hover:bg-[var(--primary-deep)] shadow-[0_4px_14px_rgb(234_40_4_/0.25)]",
        // Dark CTA — equal-weight secondary on cream
        dark:
          "bg-[var(--surface-dark)] text-[var(--on-dark)] hover:bg-black",
        // Outlined — tertiary
        outline:
          "bg-[var(--surface-card)] text-[var(--ink)] border border-[var(--hairline-strong)] hover:bg-[var(--surface-bone)]",
        // Ghost — sub-actions
        ghost:
          "bg-[var(--canvas)] text-[var(--ink)] hover:bg-[var(--surface-bone)]",
        // Inline secondary on cream (no border)
        secondary:
          "bg-[var(--surface-bone)] text-[var(--ink)] hover:bg-[#ece8dd]",
        // Destructive
        destructive:
          "bg-[var(--error)] text-white hover:bg-[#b91c1c]",
        link:
          "text-[var(--link)] underline-offset-4 hover:underline rounded-none",
      },
      size: {
        default: "h-11 px-6 text-button-md",
        sm: "h-9 px-4 text-button-sm",
        lg: "h-12 px-7 text-button-md",
        xl: "h-14 px-8 text-button-md",
        icon: "h-9 w-9",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";

export { Button, buttonVariants };
