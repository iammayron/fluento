import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

/** Square, borderless button around a single icon. The label is required: the icon alone says nothing to a screen reader. */
export function IconButton({
  size = "sm",
  type = "button",
  className,
  ...props
}: ComponentProps<"button"> & { "aria-label": string; size?: "sm" | "md" }) {
  return (
    <button
      type={type}
      className={cn(
        "rounded-lg text-fg-subtle transition hover:bg-white/5 hover:text-fg disabled:opacity-50",
        size === "sm" ? "p-1.5" : "p-2",
        className,
      )}
      {...props}
    />
  );
}
