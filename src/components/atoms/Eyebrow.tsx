import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

/** Small uppercase section heading ("Histórico", "Nível"). */
export function Eyebrow({ className, ...props }: ComponentProps<"p">) {
  return <p className={cn("text-2xs font-medium uppercase tracking-wide text-fg-faint", className)} {...props} />;
}
