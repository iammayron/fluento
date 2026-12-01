"use client";
import { useCallback, useRef, useState } from "react";
import { Gauge, Menu } from "lucide-react";
import { useDismiss } from "@/hooks/useDismiss";
import { useChat, useTeacher } from "@/store/chat";
import { useT } from "@/i18n";
import { Avatar } from "@/components/atoms/Avatar";
import { Card } from "@/components/atoms/Card";
import { IconButton } from "@/components/atoms/IconButton";
import { Toggle } from "@/components/atoms/Toggle";
import { SegmentedControl } from "@/components/molecules/SegmentedControl";
import { UserMenu } from "./UserMenu";

export function ChatHeader() {
  const { activeTeacher, autoPlay, setAutoPlay, showTranslations, setShowTranslations, setSidebarOpen } = useChat();
  const t = useTeacher(activeTeacher);
  const tr = useT();
  return (
    <header className="flex h-14 shrink-0 items-center justify-between border-b border-line px-4">
      <div className="flex items-center gap-3">
        <IconButton className="md:hidden" onClick={() => setSidebarOpen(true)} aria-label={tr("header.openMenu")}>
          <Menu className="h-5 w-5" />
        </IconButton>
        <Avatar teacher={t} size={28} />
        <div className="leading-tight">
          <div className="text-sm font-medium">{t.name}</div>
          <div className="text-2xs text-fg-faint">{t.city}, {t.country}</div>
        </div>
      </div>
      <div className="flex items-center gap-4">
        <SpeedControl />
        <Toggle checked={autoPlay} onChange={setAutoPlay} label={tr("header.autoPlay")} />
        <Toggle checked={showTranslations} onChange={setShowTranslations} label={tr("header.translations")} />
        <UserMenu />
      </div>
    </header>
  );
}

const QUICK = [1, 1.25, 1.5, 1.75, 2].map((r) => ({ value: String(r), label: `${r}×` }));
const fmt = (r: number) => `${Number(r.toFixed(2))}×`;

/** Teacher voice speed: a button showing the current speed, opening a slider (0.25x-2x) with quick picks. Applies instantly, pitch kept. */
function SpeedControl() {
  const rate = useChat((s) => s.playbackRate);
  const setRate = useChat((s) => s.setPlaybackRate);
  const t = useT();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useDismiss(ref, useCallback(() => setOpen(false), []), { enabled: open });

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label={t("header.speedAria", { rate: fmt(rate) })}
        className={`inline-flex h-7 items-center gap-1.5 rounded-full border px-2.5 text-2xs font-medium tabular-nums transition ${
          open ? "border-accent text-fg" : "border-line text-fg-muted hover:text-fg"
        }`}
      >
        <Gauge className="h-3.5 w-3.5 text-fg-subtle" aria-hidden />
        {fmt(rate)}
      </button>
      {open && (
        <Card className="absolute right-0 top-9 z-30 w-64 p-3 shadow-2xl shadow-black/60">
          <div className="mb-2 flex items-center justify-between text-xs">
            <span className="text-fg-subtle">{t("header.speed")}</span>
            <span className="font-semibold tabular-nums text-fg">{fmt(rate)}</span>
          </div>
          <input
            type="range"
            min={0.25}
            max={2}
            step={0.05}
            value={rate}
            onChange={(e) => setRate(Number(e.target.value))}
            aria-label={t("header.speed")}
            className="w-full accent-accent"
          />
          <div className="mt-1 flex justify-between text-3xs tabular-nums text-fg-faint">
            <span>0.25×</span>
            <span>2×</span>
          </div>
          <SegmentedControl
            aria-label={t("header.speed")}
            options={QUICK}
            value={String(rate)}
            onChange={(r) => setRate(Number(r))}
            className="mt-2 tabular-nums"
          />
        </Card>
      )}
    </div>
  );
}
