"use client";
import { Loader2, Pause, Play } from "lucide-react";
import type { PlaySource } from "@/lib/ttsClient";
import { usePlayer } from "@/store/player";
import { useT } from "@/i18n";

interface Props {
  audioId: string;
  resolveUrl: () => Promise<PlaySource>;
  label?: string;
  variant?: "pill" | "icon";
  disabled?: boolean;
  tone?: "neutral" | "success";
  className?: string;
}

export function PlayButton({ audioId, resolveUrl, label, variant = "pill", disabled, tone = "neutral", className = "" }: Props) {
  const t = useT();
  const playing = usePlayer((s) => s.playingId === audioId);
  const loading = usePlayer((s) => s.loadingId === audioId);
  const toggle = usePlayer((s) => s.toggle);
  const Icon = loading ? Loader2 : playing ? Pause : Play;
  const toneCls =
    tone === "success"
      ? "border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/10"
      : "border-line text-zinc-300 hover:bg-white/5";

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => toggle(audioId, resolveUrl)}
      aria-label={label ?? (playing ? t("play.pause") : t("play.listen"))}
      className={`inline-flex items-center gap-1.5 rounded-full border text-xs font-medium transition disabled:opacity-40 disabled:pointer-events-none ${toneCls} ${
        variant === "icon" ? "h-7 w-7 justify-center" : "h-8 px-3"
      } ${playing ? "bg-white/5" : ""} ${className}`}
    >
      <Icon className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} fill={playing ? "currentColor" : "none"} />
      {variant === "pill" && label}
    </button>
  );
}
