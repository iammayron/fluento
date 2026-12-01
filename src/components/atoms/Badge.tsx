import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

/** Tiny code chip, e.g. a teacher's accent ("US", "UK"). */
export function Badge({ className, ...props }: ComponentProps<"span">) {
  return <span className={cn("rounded bg-white/10 px-1.5 py-px text-3xs font-semibold text-fg-muted", className)} {...props} />;
}
