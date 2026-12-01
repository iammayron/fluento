"use client";
import { Check } from "lucide-react";
import { useT } from "@/i18n";
import { initKokoro } from "@/lib/ttsClient";
import { useChat } from "@/store/chat";
import { Button } from "@/components/atoms/Button";
import { ProgressBar } from "@/components/atoms/ProgressBar";
import { Dialog } from "@/components/molecules/Dialog";

const mb = (bytes: number) => (bytes / 1e6).toFixed(0);
const stay = () => {}; // can't be dismissed: the app needs the models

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
    // z-[60] stacking context: sits above another open dialog (Dialog's Scrim is z-50).
    <div className="fixed z-[60]">
      <Dialog onClose={stay} labelledBy="models-dl-title">
        <h2 id="models-dl-title" className="text-base font-semibold">{t("voiceDl.title")}</h2>
        {error ? (
          <>
            <p className="mt-1.5 text-sm text-error">{t("voiceDl.failed", { error })}</p>
            <Button onClick={() => void initKokoro()} className="mt-4 w-full">
              {t("common.tryAgain")}
            </Button>
          </>
        ) : (
          <>
            <p className="mt-1.5 text-sm leading-relaxed text-fg-subtle">{t("voiceDl.info")}</p>

            <ProgressBar value={pct / 100} aria-label={t("voiceDl.title")} className="mt-5" />
            <div className="mt-2 flex justify-between text-xs tabular-nums text-fg-subtle">
              <span>{total ? t("voiceDl.progress", { loaded: mb(loaded), total: mb(total) }) : t("voiceDl.connecting")}</span>
              <span>{pct}%</span>
            </div>

            {parts.length > 0 && (
              <ul className="mt-4 space-y-2 border-t border-line pt-4 text-xs">
                {parts.map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-3">
                    <span className="text-fg-muted">{t(p.id === "kokoro" ? "voiceDl.kokoro" : "voiceDl.whisper")}</span>
                    {p.downloaded ? (
                      <span className="inline-flex items-center gap-1 text-correct">
                        <Check className="h-3.5 w-3.5" /> {t("voiceDl.ready")}
                      </span>
                    ) : (
                      <span className="tabular-nums text-fg-faint">{p.total ? t("voiceDl.progress", { loaded: mb(p.loaded), total: mb(p.total) }) : t("voiceDl.connecting")}</span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </Dialog>
    </div>
  );
}
