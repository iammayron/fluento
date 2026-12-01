"use client";
import { Check } from "lucide-react";
import { useT } from "@/i18n";
import { initKokoro } from "@/lib/ttsClient";
import { useChat } from "@/store/chat";

const mb = (bytes: number) => (bytes / 1e6).toFixed(0);

/**
 * Blocks the app while the required local models download (first run): Kokoro for the voices and
 * Whisper for word timing. The server keeps both in the project's models/ folder.
 */
export function VoiceDownloadDialog() {
  const t = useT();
  const status = useChat((s) => s.kokoro);
  if (!status || status.downloaded) return null;
  const { pct, loaded, total, error, parts = [] } = status;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-4" role="dialog" aria-modal="true" aria-labelledby="models-dl-title">
      <div className="w-full max-w-sm rounded-2xl border border-line bg-elevated p-6">
        <h2 id="models-dl-title" className="text-base font-semibold">{t("voiceDl.title")}</h2>
        {error ? (
          <>
            <p className="mt-1.5 text-sm text-red-300">{t("voiceDl.failed", { error })}</p>
            <button onClick={() => void initKokoro()} className="mt-4 w-full rounded-lg bg-accent py-2 text-sm font-medium text-white">
              {t("common.tryAgain")}
            </button>
          </>
        ) : (
          <>
            <p className="mt-1.5 text-sm leading-relaxed text-zinc-400">{t("voiceDl.info")}</p>

            <div className="mt-5 h-2 overflow-hidden rounded-full bg-white/10" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
              <div className="h-full rounded-full bg-accent transition-[width] duration-300" style={{ width: `${pct}%` }} />
            </div>
            <div className="mt-2 flex justify-between text-xs tabular-nums text-zinc-400">
              <span>{total ? t("voiceDl.progress", { loaded: mb(loaded), total: mb(total) }) : t("voiceDl.connecting")}</span>
              <span>{pct}%</span>
            </div>

            {parts.length > 0 && (
              <ul className="mt-4 space-y-2 border-t border-line pt-4 text-xs">
                {parts.map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-3">
                    <span className="text-zinc-300">{t(p.id === "kokoro" ? "voiceDl.kokoro" : "voiceDl.whisper")}</span>
                    {p.downloaded ? (
                      <span className="inline-flex items-center gap-1 text-emerald-300">
                        <Check className="h-3.5 w-3.5" /> {t("voiceDl.ready")}
                      </span>
                    ) : (
                      <span className="tabular-nums text-zinc-500">{p.total ? t("voiceDl.progress", { loaded: mb(p.loaded), total: mb(p.total) }) : t("voiceDl.connecting")}</span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>
    </div>
  );
}
