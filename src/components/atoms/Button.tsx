import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

const VARIANT = {
  primary: "bg-accent font-medium text-white hover:bg-accent-hover",
  secondary: "border border-line text-fg-muted hover:bg-white/5",
  ghost: "text-fg-subtle hover:bg-white/5 hover:text-fg",
  danger: "bg-danger font-medium text-white hover:bg-danger-hover",
  ai: "border border-accent/50 bg-accent/10 font-medium text-accent-fg hover:bg-accent/20",
} as const;

const SIZE = { sm: "px-3 py-1.5 text-sm", md: "px-4 py-2 text-sm" } as const;

export type ButtonProps = ComponentProps<"button"> & {
  variant?: keyof typeof VARIANT;
  size?: keyof typeof SIZE;
  /** Fully rounded ends instead of `rounded-lg`. */
  pill?: boolean;
};

type Look = Pick<ButtonProps, "variant" | "size" | "pill">;

/** Button classes, for elements that must look like a Button but aren't one (e.g. a Next `<Link>`). */
export const buttonClass = ({ variant = "primary", size = "md", pill }: Look = {}) =>
  cn(
    "inline-flex items-center justify-center gap-1.5 transition disabled:opacity-50",
    pill ? "rounded-full" : "rounded-lg",
    VARIANT[variant],
    SIZE[size],
  );

/** Text button. `className` adds classes; it can't override these (no tailwind-merge). */
export function Button({ variant, size, pill, type = "button", className, ...props }: ButtonProps) {
  return <button type={type} className={cn(buttonClass({ variant, size, pill }), className)} {...props} />;
}
