import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

/** `value` runs 0–1 (clamped). Pass an `aria-label` saying what is progressing. */
export function ProgressBar({
  value,
  size = "md",
  className,
  ...props
}: Omit<ComponentProps<"div">, "children"> & { value: number; size?: "sm" | "md" }) {
  const pct = Math.round(Math.min(1, Math.max(0, value)) * 100);
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={pct}
      className={cn("overflow-hidden rounded-full bg-white/10", size === "sm" ? "h-1" : "h-2", className)}
      {...props}
    >
      <div className="h-full rounded-full bg-accent transition-[width] duration-300" style={{ width: `${pct}%` }} />
    </div>
  );
}
