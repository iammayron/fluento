"use client";
import { useState } from "react";
import { Brain, LogOut, Settings, User } from "lucide-react";
import { logout } from "@/app/(app)/actions";
import { useT } from "@/i18n";
import { useSessionUser } from "@/components/providers/SessionUser";
import { UserAvatar } from "@/components/atoms/UserAvatar";
import { Menu } from "@/components/molecules/Menu";
import { SettingsDialog } from "./SettingsDialog";

/** Header avatar menu: profile, memories (coming soon), settings, logout. Renders nothing outside the signed-in layout. */
export function UserMenu() {
  const user = useSessionUser();
  const t = useT();
  const [settingsOpen, setSettingsOpen] = useState(false);
  if (!user) return null;
  const icon = "h-4 w-4";
  return (
    <>
      <Menu
        label={t("menu.account")}
        trigger={<UserAvatar src={user.image} name={user.name || user.email} size={30} />}
        header={
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-fg">{user.name}</p>
            <p className="truncate text-2xs text-fg-faint">{user.email}</p>
          </div>
        }
        items={[
          { label: t("menu.profile"), href: "/profile", icon: <User className={icon} /> },
          { label: t("menu.memories"), href: "/memories", icon: <Brain className={icon} />, badge: t("menu.soon") },
          { label: t("menu.settings"), onSelect: () => setSettingsOpen(true), icon: <Settings className={icon} /> },
          { label: t("menu.logout"), onSelect: () => void logout(), icon: <LogOut className={icon} />, danger: true },
        ]}
      />
      {settingsOpen && <SettingsDialog onClose={() => setSettingsOpen(false)} />}
    </>
  );
}
