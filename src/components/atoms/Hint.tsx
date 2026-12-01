import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

/** Small helper text under a control. */
export function Hint({ className, ...props }: ComponentProps<"span">) {
  return <span className={cn("mt-1 block text-2xs leading-snug text-fg-faint", className)} {...props} />;
}
