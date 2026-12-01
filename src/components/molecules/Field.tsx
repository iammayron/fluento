import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { Hint } from "@/components/atoms/Hint";
import { Label } from "@/components/atoms/Label";

/** Label + control + optional hint, wrapped in a `<label>` so clicking the text focuses the control. */
export function Field({ label, hint, className, children }: { label: ReactNode; hint?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <label className={cn("block", className)}>
      <Label>{label}</Label>
      {children}
      {hint && <Hint>{hint}</Hint>}
    </label>
  );
}
