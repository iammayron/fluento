import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

/** Full-screen dimmed backdrop that centres its child. Use `Dialog` for modals; this is its backdrop. */
export function Scrim({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4", className)} {...props} />;
}
