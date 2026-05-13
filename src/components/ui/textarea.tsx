import * as React from "react"

import { cn } from "@/lib/utils"

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  const [isFocused, setIsFocused] = React.useState(false);

  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "flex field-sizing-content min-h-16 w-full rounded-md px-3 py-2 text-body-md transition-colors outline-none disabled:cursor-not-allowed disabled:opacity-50",
        className
      )}
      style={{
        backgroundColor: 'var(--color-surface-elevated)',
        color: 'var(--color-on-dark)',
        borderWidth: '1px',
        borderColor: isFocused ? 'var(--color-hairline-strong)' : 'var(--color-hairline)',
      }}
      onFocus={(e) => {
        setIsFocused(true);
        props.onFocus?.(e);
      }}
      onBlur={(e) => {
        setIsFocused(false);
        props.onBlur?.(e);
      }}
      {...props}
    />
  )
}

export { Textarea }
