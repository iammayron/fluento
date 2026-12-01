import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";
import { fieldClass } from "./Input";

export function Select({ className, ...props }: ComponentProps<"select">) {
  return <select className={cn(fieldClass, "rounded-lg", className)} {...props} />;
}
