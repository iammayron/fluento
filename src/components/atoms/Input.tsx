import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

/** Shared by Input, Select and Textarea. */
export const fieldClass =
  "w-full border border-line bg-surface px-3 py-2 text-sm text-fg outline-none placeholder:text-fg-faint focus:border-accent disabled:opacity-50";

export function Input({ className, ...props }: ComponentProps<"input">) {
  return <input className={cn(fieldClass, "rounded-lg", className)} {...props} />;
}
