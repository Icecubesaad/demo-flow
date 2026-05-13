import { mergeProps } from "@base-ui/react/merge-props"
import { useRender } from "@base-ui/react/use-render"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const badgeVariants = cva(
  "group/badge inline-flex h-5 w-fit shrink-0 items-center justify-center gap-1 overflow-hidden rounded-xs px-2 py-0.5 text-caption-sm font-medium whitespace-nowrap transition-all has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&>svg]:pointer-events-none [&>svg]:size-3!",
  {
    variants: {
      variant: {
        // Raycast badge-pro style
        default: "",
        // Raycast badge-info-soft style
        info: "",
        // Status badges for dashboard
        success: "",
        warning: "",
        error: "",
        // Outline style
        outline: "",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

function Badge({
  className,
  variant = "default",
  render,
  style,
  ...props
}: useRender.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  
  const getVariantStyles = () => {
    switch (variant) {
      case "default":
        return {
          backgroundColor: 'var(--color-surface-elevated)',
          color: 'var(--color-on-dark-mute)',
        };
      case "info":
        return {
          backgroundColor: 'var(--color-accent-blue-soft)',
          color: 'var(--color-accent-blue)',
        };
      case "success":
        return {
          backgroundColor: 'var(--color-accent-green-soft)',
          color: 'var(--color-accent-green)',
        };
      case "warning":
        return {
          backgroundColor: 'var(--color-accent-yellow-soft)',
          color: 'var(--color-accent-yellow)',
        };
      case "error":
        return {
          backgroundColor: 'var(--color-accent-red-soft)',
          color: 'var(--color-accent-red)',
        };
      case "outline":
        return {
          backgroundColor: 'transparent',
          borderWidth: '1px',
          borderColor: 'var(--color-hairline)',
          color: 'var(--color-on-dark)',
        };
      default:
        return {};
    }
  };

  return useRender({
    defaultTagName: "span",
    props: mergeProps<"span">(
      {
        className: cn(badgeVariants({ variant }), className),
        style: { ...getVariantStyles(), ...style },
      },
      props
    ),
    render,
    state: {
      slot: "badge",
      variant,
    },
  })
}

export { Badge, badgeVariants }
