import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

const VARIANT = {
  ghost: "text-fg-subtle hover:bg-white/5 hover:text-fg",
  primary: "bg-accent text-white hover:bg-accent-hover",
  danger: "bg-danger text-white hover:bg-danger-hover",
} as const;

/** Square, borderless button around a single icon. The label is required: the icon alone says nothing to a screen reader. */
export function IconButton({
  variant = "ghost",
  size = "sm",
  type = "button",
  className,
  ...props
}: ComponentProps<"button"> & { "aria-label": string; variant?: keyof typeof VARIANT; size?: "sm" | "md" }) {
  return (
    <button
      type={type}
      className={cn(
        "rounded-lg transition disabled:opacity-50",
        VARIANT[variant],
        size === "sm" ? "p-1.5" : "p-2",
        className,
      )}
      {...props}
    />
  );
}
