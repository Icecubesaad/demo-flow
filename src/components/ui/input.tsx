import * as React from "react";
import { cn } from "@/lib/utils";

export interface InputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(
          "flex h-11 w-full rounded-full bg-[var(--surface-card)] border border-[var(--hairline)] px-5 py-2 text-body-md text-[var(--ink)] placeholder:text-[var(--ash)] outline-none transition-all focus:border-[var(--hairline-strong)] focus:ring-[3px] focus:ring-[var(--color-ring-focus)] disabled:cursor-not-allowed disabled:opacity-50",
          className
        )}
        ref={ref}
        {...props}
      />
    );
  }
);
Input.displayName = "Input";

export { Input };
