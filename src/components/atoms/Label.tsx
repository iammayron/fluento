import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

/** Field label text. A span, so it can sit inside the `<label>` that `Field` wraps around the control. */
export function Label({ className, ...props }: ComponentProps<"span">) {
  return <span className={cn("mb-1 block text-xs font-medium text-fg-muted", className)} {...props} />;
}
