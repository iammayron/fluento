"use client";
import { Languages } from "lucide-react";
import { cn } from "@/lib/cn";

/**
 * The "PT" pill that shows a message's translation. `pressed` is this message's own toggle; `showing` is
 * whether the translation is visible at all (it can also be on because "translate all" is on).
 */
export function TranslationToggle({ pressed, showing = pressed, onToggle }: { pressed: boolean; showing?: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={pressed}
      className={cn(
        "inline-flex h-7 items-center gap-1.5 rounded-full border border-line px-2.5 text-xs transition hover:bg-white/5",
        showing ? "bg-white/5 text-fg" : "text-fg-subtle",
      )}
    >
      <Languages className="h-3.5 w-3.5" /> PT
    </button>
  );
}
