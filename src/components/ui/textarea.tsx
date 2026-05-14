import * as React from "react";
import { cn } from "@/lib/utils";

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "flex min-h-24 w-full rounded-2xl bg-[var(--surface-card)] border border-[var(--hairline)] px-5 py-3 text-body-md text-[var(--ink)] placeholder:text-[var(--ash)] outline-none transition-all focus:border-[var(--hairline-strong)] focus:ring-[3px] focus:ring-[var(--color-ring-focus)] disabled:cursor-not-allowed disabled:opacity-50",
        className
      )}
      {...props}
    />
  );
}

export { Textarea };
