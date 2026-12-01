"use client";
import { initKokoro } from "@/lib/ttsClient";
import { useChat } from "@/store/chat";
import { useT } from "@/i18n";

const mb = (bytes: number) => (bytes / 1e6).toFixed(0);

/** Opens by itself while the server downloads Kokoro. Hiding it keeps the % in the header, which reopens it. */
export function VoiceDownloadDialog() {
  const t = useT();
  const status = useChat((s) => s.kokoro);
  const hidden = useChat((s) => s.voiceDialogHidden);
  const setHidden = useChat((s) => s.setVoiceDialogHidden);
  if (!status || status.downloaded || hidden) return null;
  const { pct, loaded, total, error } = status;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" role="dialog" aria-modal="true" aria-labelledby="voice-dl-title">
      <div className="w-full max-w-sm rounded-2xl border border-line bg-elevated p-6">
        <h2 id="voice-dl-title" className="text-base font-semibold">{t("voiceDl.title")}</h2>
        {error ? (
          <>
            <p className="mt-1.5 text-sm text-red-300">{t("voiceDl.failed", { error })}</p>
            <button onClick={() => void initKokoro()} className="mt-4 w-full rounded-lg bg-accent py-2 text-sm font-medium text-white">
              {t("common.tryAgain")}
            </button>
          </>
        ) : (
          <>
            <p className="mt-1.5 text-sm text-zinc-400">
              {t("voiceDl.infoBefore")} <code className="text-zinc-300">models/</code> {t("voiceDl.infoAfter")}
            </p>
            <div className="mt-5 h-2 overflow-hidden rounded-full bg-white/10" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
              <div className="h-full rounded-full bg-accent transition-[width] duration-300" style={{ width: `${pct}%` }} />
            </div>
            <div className="mt-2 flex justify-between text-xs tabular-nums text-zinc-400">
              <span>{total ? t("voiceDl.progress", { loaded: mb(loaded), total: mb(total) }) : t("voiceDl.connecting")}</span>
              <span>{pct}%</span>
            </div>
          </>
        )}
        <button onClick={() => setHidden(true)} className="mt-3 w-full rounded-lg border border-line py-2 text-sm text-zinc-300 transition hover:bg-white/5">
          {t("voiceDl.background")}
        </button>
      </div>
    </div>
  );
}
