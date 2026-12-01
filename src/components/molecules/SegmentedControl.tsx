"use client";
import type { KeyboardEvent, ReactNode } from "react";
import { cn } from "@/lib/cn";

/** One-of-N picker (radiogroup). Arrow keys move the selection; only the selected option (or the first, when none is) is in the tab order. */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  className,
  "aria-label": label,
}: {
  options: { value: T; label: ReactNode }[];
  value: T;
  onChange: (v: T) => void;
  className?: string;
  "aria-label": string;
}) {
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const i = (options.findIndex((o) => o.value === value) + step + options.length) % options.length;
    onChange(options[i].value);
    e.currentTarget.querySelectorAll<HTMLElement>('[role="radio"]')[i]?.focus();
  };

  const tabbable = Math.max(0, options.findIndex((o) => o.value === value));

  return (
    <div role="radiogroup" aria-label={label} onKeyDown={onKey} className={cn("flex gap-1 rounded-lg border border-line bg-surface p-1", className)}>
      {options.map((o, i) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            tabIndex={i === tabbable ? 0 : -1}
            onClick={() => onChange(o.value)}
            className={cn(
              "inline-flex flex-1 items-center justify-center gap-1 rounded-md px-2.5 py-1.5 text-2xs font-medium transition",
              on ? "bg-accent text-white" : "text-fg-subtle hover:text-fg",
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
