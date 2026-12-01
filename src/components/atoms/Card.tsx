import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

/** Raised surface. No padding: add `p-3`/`p-4` (and `shadow-2xl shadow-black/60` for a floating panel). */
export function Card({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("rounded-xl border border-line bg-elevated", className)} {...props} />;
}
