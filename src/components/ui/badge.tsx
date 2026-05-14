import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex h-6 items-center justify-center gap-1.5 rounded-full px-2.5 py-0.5 text-caption-sm font-medium whitespace-nowrap transition-all border",
  {
    variants: {
      variant: {
        default: "bg-[var(--canvas)] text-[var(--ink)] border-[var(--hairline)]",
        success: "bg-[var(--success)] text-white border-transparent",
        info: "bg-[#dbeafe] text-[#1d4ed8] border-[#bfdbfe]",
        warning: "bg-[#fef3c7] text-[#92400e] border-[#fde68a]",
        error: "bg-[#fee2e2] text-[#991b1b] border-[#fecaca]",
        violet: "bg-[#ede9fe] text-[#6d28d9] border-[#ddd6fe]",
        pink: "bg-[#fce7f3] text-[#9d174d] border-[#fbcfe8]",
        cyan: "bg-[#cffafe] text-[#0e7490] border-[#a5f3fc]",
        amber: "bg-[#fef3c7] text-[#b45309] border-[#fde68a]",
        emerald: "bg-[#d1fae5] text-[#065f46] border-[#a7f3d0]",
        outline: "bg-transparent text-[var(--ink)] border-[var(--hairline-strong)]",
        dark: "bg-[var(--surface-dark)] text-[var(--on-dark)] border-transparent",
        primary: "bg-[var(--primary)] text-white border-transparent",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

function Badge({
  className,
  variant = "default",
  render,
  ...props
}: useRender.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return useRender({
    defaultTagName: "span",
    props: mergeProps<"span">(
      { className: cn(badgeVariants({ variant }), className) },
      props
    ),
    render,
    state: { slot: "badge", variant },
  });
}

export { Badge, badgeVariants };
