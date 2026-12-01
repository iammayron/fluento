import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

/** Keyboard shortcut hint. */
export function Kbd({ className, ...props }: ComponentProps<"kbd">) {
  return <kbd className={cn("rounded border border-line px-1.5 py-px font-sans text-3xs font-medium", className)} {...props} />;
}
