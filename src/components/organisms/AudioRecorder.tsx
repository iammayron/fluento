"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Check, Mic, X } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { useAnalyser } from "@/hooks/useAnalyser";
import { useVoiceRecorder } from "@/hooks/useVoiceRecorder";
import { useT, type Key } from "@/i18n";
import { Kbd } from "@/components/atoms/Kbd";
import { Spinner } from "@/components/atoms/Spinner";

const MAX_MS = 60_000;
const MIN_MS = 700;

interface Props {
  disabled?: boolean;
  onSend: (rec: { blob: Blob; durationMs: number }) => void;
}

function Visualizer({ analyser }: { analyser: AnalyserNode | null }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const data = useRef(new Uint8Array(0));
  useAnalyser(analyser, (an) => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    if (data.current.length !== an.frequencyBinCount) data.current = new Uint8Array(an.frequencyBinCount);
    const dpr = window.devicePixelRatio || 1;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (canvas.width !== w * dpr) { canvas.width = w * dpr; canvas.height = h * dpr; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    an.getByteFrequencyData(data.current);
    const bars = 32, gap = 3, bw = (w - gap * (bars - 1)) / bars;
    for (let i = 0; i < bars; i++) {
      const v = data.current[Math.floor((i / bars) * data.current.length * 0.7)] / 255;
      const bh = Math.max(3, v * h);
      ctx.fillStyle = `rgba(129,140,248,${0.45 + v * 0.55})`; // accent-hover
      ctx.beginPath();
      ctx.roundRect(i * (bw + gap), (h - bh) / 2, bw, bh, 2);
      ctx.fill();
    }
  });
  return <canvas ref={ref} className="h-8 w-full" />;
}

export function AudioRecorder({ disabled, onSend }: Props) {
  const { start: open, stop, cancel, opening, recording, analyser } = useVoiceRecorder();
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState<Key | null>(null);
  const t = useT();
  const startedAt = useRef(0);
  const root = useRef<HTMLDivElement>(null);
  // Latest onSend without making `send` change: parents pass inline callbacks, and a new `send` would re-run the
  // timer effect below mid-recording, resetting the clock and the 60 s cap (placement test re-renders on every analysis).
  const onSendRef = useRef(onSend);
  onSendRef.current = onSend;

  const flash = (m: Key) => {
    setError(m);
    setTimeout(() => setError(null), 3500);
  };

  const start = useCallback(async () => {
    const err = await open();
    if (err) flash(err);
  }, [open]);

  const send = useCallback(async () => {
    try {
      const result = await stop();
      if (!result) return; // nothing recording, or already finishing
      if (result.durationMs < MIN_MS || result.blob.size === 0) return flash("rec.tooShort");
      onSendRef.current({ blob: result.blob, durationMs: result.durationMs });
    } catch {
      flash("rec.finishFailed");
    }
  }, [stop]);

  useEffect(() => {
    if (!recording) return;
    startedAt.current = performance.now();
    setElapsed(0);
    const id = setInterval(() => {
      const ms = performance.now() - startedAt.current;
      setElapsed(ms);
      if (ms >= MAX_MS) void send();
    }, 200);
    return () => clearInterval(id);
  }, [recording, send]);

  // Space: start / send. Enter: send. Esc: cancel.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      // e.target can be the document itself (no .closest), e.g. keys pressed with nothing focused.
      if (e.target instanceof Element && e.target.closest("input, textarea, select, [contenteditable='true'], [role='menu']")) return;
      // Another modal on top (e.g. the voice download) owns the keyboard.
      const modals = Array.from(document.querySelectorAll('[aria-modal="true"]'));
      if (modals.some((m) => !m.contains(root.current))) return;
      if (e.code === "Space") {
        e.preventDefault(); // also stops Space from "clicking" a focused button
        if (opening) return; // mic still opening: ignore the impatient second press (useVoiceRecorder guards too)
        // A second press right after the mic opened is a double press, not "send".
        if (recording) performance.now() - startedAt.current > 500 && void send();
        else if (!disabled) void start();
      } else if (e.key === "Enter" && recording) {
        e.preventDefault();
        void send();
      } else if (e.key === "Escape" && recording) {
        e.preventDefault();
        cancel();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [disabled, opening, recording, start, send, cancel]);

  const mm = Math.floor(elapsed / 60000);
  const ss = String(Math.floor((elapsed % 60000) / 1000)).padStart(2, "0");

  return (
    <div ref={root} className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex flex-col items-center gap-2 bg-gradient-to-t from-surface via-surface/90 to-transparent px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-10">
      <AnimatePresence>
        {error && (
          <motion.p initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="pointer-events-auto rounded-full border border-line bg-elevated px-3 py-1.5 text-xs text-error">
            {t(error)}
          </motion.p>
        )}
      </AnimatePresence>

      <motion.div layout className="pointer-events-auto flex h-16 items-center rounded-full border border-line bg-elevated/95 px-2 shadow-2xl shadow-black/50 backdrop-blur">
        {recording ? (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex w-[min(86vw,420px)] items-center gap-3">
            <button onClick={cancel} aria-label={t("rec.cancelAria")} title={t("rec.cancelTitle")} className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-fg-subtle transition hover:bg-white/5 hover:text-fg">
              <X className="h-5 w-5" />
            </button>
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <span className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-error" />
              <span className="w-10 shrink-0 text-sm tabular-nums text-fg-muted">{mm}:{ss}</span>
              <div className="min-w-0 flex-1"><Visualizer analyser={analyser} /></div>
            </div>
            <div className="relative">
              <span className="absolute inset-0 animate-ring rounded-full bg-accent/50" />
              <button onClick={send} aria-label={t("rec.sendAria")} title={t("rec.sendTitle")} className="relative flex h-12 w-12 items-center justify-center rounded-full bg-accent text-white transition hover:bg-accent-hover">
                <Check className="h-5 w-5" />
              </button>
            </div>
          </motion.div>
        ) : (
          <button
            onClick={start}
            disabled={disabled || opening}
            className="flex h-12 items-center gap-3 rounded-full bg-accent pl-4 pr-6 text-sm font-medium text-white transition hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
          >
            {opening ? <Spinner className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
            {opening ? t("rec.opening") : disabled ? t("rec.teacherReplying") : t("rec.tapToTalk")}
            {!disabled && !opening && <kbd className="hidden rounded border border-white/30 px-1.5 py-px font-sans text-3xs font-medium text-white/80 sm:inline-block">{t("rec.space")}</kbd>}
          </button>
        )}
      </motion.div>

      {/* Keyboard hints: desktop only (sm+), where a keyboard is likely. */}
      {recording && (
        <p className="hidden items-center gap-3 text-2xs text-fg-faint sm:flex">
          <span><Kbd>Esc</Kbd> {t("rec.cancel")}</span>
          <span><Kbd>Enter</Kbd> {t("rec.or")} <Kbd>{t("rec.space")}</Kbd> {t("rec.send")}</span>
        </p>
      )}
    </div>
  );
}
