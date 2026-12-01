import type { ReactNode } from "react";
import type { Teacher } from "@/config/teachers";
import { cn } from "@/lib/cn";
import { Avatar } from "@/components/atoms/Avatar";
import { Badge } from "@/components/atoms/Badge";

/**
 * Avatar, name, accent badge and a one-line subtitle, plus an optional trailing slot (play button, actions).
 * Content only: the caller supplies the container (a button, a list item…) with its border, padding and state.
 */
export function TeacherRow({
  teacher,
  subtitle,
  avatarSize,
  trailing,
  className,
}: {
  teacher: Teacher;
  subtitle: ReactNode;
  avatarSize?: number;
  trailing?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex min-w-0 flex-1 items-center gap-3", className)}>
      <Avatar teacher={teacher} size={avatarSize} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium">{teacher.name}</span>
          <Badge>{teacher.accent}</Badge>
        </div>
        <p className="truncate text-xs text-fg-faint">{subtitle}</p>
      </div>
      {trailing}
    </div>
  );
}
