"use client";
import { useEffect, useRef, useState } from "react";
import { Gauge, Menu } from "lucide-react";
import { useChat, useTeacher } from "@/store/chat";
import { useT } from "@/i18n";
import { Avatar } from "./Avatar";
import { Toggle } from "./Toggle";

export function ChatHeader() {
  const { activeTeacher, autoPlay, setAutoPlay, showTranslations, setShowTranslations, setSidebarOpen, kokoro, setVoiceDialogHidden } = useChat();
  const t = useTeacher(activeTeacher);
  const tr = useT();
  return (
    <header className="flex h-14 shrink-0 items-center justify-between border-b border-line px-4">
      <div className="flex items-center gap-3">
        <button className="text-zinc-400 md:hidden" onClick={() => setSidebarOpen(true)} aria-label={tr("header.openMenu")}>
          <Menu className="h-5 w-5" />
        </button>
        <Avatar teacher={t} size={28} />
        <div className="leading-tight">
          <div className="text-sm font-medium">{t.name}</div>
          <div className="text-[11px] text-zinc-500">{t.city}, {t.country}</div>
        </div>
      </div>
      <div className="flex items-center gap-4">
        {kokoro && !kokoro.downloaded && (
          <button onClick={() => setVoiceDialogHidden(false)} className="text-[11px] text-indigo-300 underline-offset-2 hover:underline">
            {kokoro.error ? tr("header.voiceError") : tr("header.voiceDownloading", { pct: kokoro.pct })}
          </button>
        )}
        <SpeedControl />
        <Toggle checked={autoPlay} onChange={setAutoPlay} label={tr("header.autoPlay")} />
        <Toggle checked={showTranslations} onChange={setShowTranslations} label={tr("header.translations")} />
      </div>
    </header>
  );
}

const QUICK = [1, 1.25, 1.5, 1.75, 2];
const fmt = (r: number) => `${Number(r.toFixed(2))}×`;

/** Teacher voice speed: a button showing the current speed, opening a slider (0.25x-2x) with quick picks. Applies instantly, pitch kept. */
function SpeedControl() {
  const rate = useChat((s) => s.playbackRate);
  const setRate = useChat((s) => s.setPlaybackRate);
  const t = useT();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label={t("header.speedAria", { rate: fmt(rate) })}
        className={`inline-flex h-7 items-center gap-1.5 rounded-full border px-2.5 text-[11px] font-medium tabular-nums transition ${
          open ? "border-indigo-500 text-white" : "border-line text-zinc-300 hover:text-white"
        }`}
      >
        <Gauge className="h-3.5 w-3.5 text-zinc-400" aria-hidden />
        {fmt(rate)}
      </button>
      {open && (
        <div className="absolute right-0 top-9 z-30 w-64 rounded-xl border border-line bg-elevated p-3 shadow-2xl shadow-black/60">
          <div className="mb-2 flex items-center justify-between text-xs">
            <span className="text-zinc-400">{t("header.speed")}</span>
            <span className="font-semibold tabular-nums text-white">{fmt(rate)}</span>
          </div>
          <input
            type="range"
            min={0.25}
            max={2}
            step={0.05}
            value={rate}
            onChange={(e) => setRate(Number(e.target.value))}
            aria-label={t("header.speed")}
            className="w-full accent-indigo-500"
          />
          <div className="mt-1 flex justify-between text-[10px] tabular-nums text-zinc-600">
            <span>0.25×</span>
            <span>2×</span>
          </div>
          <div className="mt-2 grid grid-cols-5 gap-1">
            {QUICK.map((r) => (
              <button
                key={r}
                onClick={() => setRate(r)}
                aria-pressed={rate === r}
                className={`rounded-md py-1 text-[11px] font-medium tabular-nums transition ${rate === r ? "bg-accent text-white" : "bg-white/5 text-zinc-300 hover:bg-white/10"}`}
              >
                {fmt(r)}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
