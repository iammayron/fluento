"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Check, Loader2, Mic, X } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { VoiceRecorder } from "@/lib/recorder";
import { usePlayer } from "@/store/player";
import { useT, type Key } from "@/i18n";

const MAX_MS = 60_000;
const KBD = "rounded border border-line px-1.5 py-px font-sans text-[10px] font-medium";
const MIN_MS = 700;

interface Props {
  disabled?: boolean;
  onSend: (rec: { blob: Blob; durationMs: number }) => void;
}

function Visualizer({ analyser }: { analyser: AnalyserNode | null }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || !analyser) return;
    const ctx = canvas.getContext("2d")!;
    const data = new Uint8Array(analyser.frequencyBinCount);
    let raf = 0;
    const draw = () => {
      const dpr = window.devicePixelRatio || 1;
      const w = canvas.clientWidth, h = canvas.clientHeight;
      if (canvas.width !== w * dpr) { canvas.width = w * dpr; canvas.height = h * dpr; }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      analyser.getByteFrequencyData(data);
      const bars = 32, gap = 3, bw = (w - gap * (bars - 1)) / bars;
      for (let i = 0; i < bars; i++) {
        const v = data[Math.floor((i / bars) * data.length * 0.7)] / 255;
        const bh = Math.max(3, v * h);
        ctx.fillStyle = `rgba(129,140,248,${0.45 + v * 0.55})`;
        ctx.beginPath();
        ctx.roundRect(i * (bw + gap), (h - bh) / 2, bw, bh, 2);
        ctx.fill();
      }
      raf = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(raf);
  }, [analyser]);
  return <canvas ref={ref} className="h-8 w-full" />;
}

export function AudioRecorder({ disabled, onSend }: Props) {
  const rec = useRef<VoiceRecorder | null>(null);
  const [recording, setRecording] = useState(false);
  const [opening, setOpening] = useState(false); // waiting for the mic: show it, so nobody presses twice
  const [elapsed, setElapsed] = useState(0);
  const [analyser, setAnalyser] = useState<AnalyserNode | null>(null);
  const [error, setError] = useState<Key | null>(null);
  const t = useT();
  const startedAt = useRef(0);
  const finishing = useRef(false);
  const starting = useRef(false);
  const root = useRef<HTMLDivElement>(null);

  const flash = (m: Key) => {
    setError(m);
    setTimeout(() => setError(null), 3500);
  };

  const start = useCallback(async () => {
    if (rec.current || starting.current) return; // a fast double Space must not open two mics
    if (!VoiceRecorder.supported()) return flash("rec.unsupported");
    usePlayer.getState().stop();
    starting.current = true;
    setOpening(true);
    try {
      const r = new VoiceRecorder();
      await r.start();
      rec.current = r;
      startedAt.current = performance.now();
      setElapsed(0);
      setAnalyser(r.analyser);
      setRecording(true);
    } catch (e) {
      const denied = e instanceof DOMException && (e.name === "NotAllowedError" || e.name === "SecurityError");
      flash(denied ? "rec.micDenied" : "rec.micFailed");
    } finally {
      starting.current = false;
      setOpening(false);
    }
  }, []);

  const cancel = useCallback(() => {
    rec.current?.cancel();
    rec.current = null;
    setRecording(false);
    setAnalyser(null);
  }, []);

  const send = useCallback(async () => {
    const r = rec.current;
    if (!r || finishing.current) return;
    finishing.current = true;
    try {
      const result = await r.stop();
      rec.current = null;
      setRecording(false);
      setAnalyser(null);
      if (result.durationMs < MIN_MS || result.blob.size === 0) return flash("rec.tooShort");
      onSend({ blob: result.blob, durationMs: result.durationMs });
    } catch {
      flash("rec.finishFailed");
      setRecording(false);
    } finally {
      finishing.current = false;
    }
  }, [onSend]);

  useEffect(() => {
    if (!recording) return;
    const id = setInterval(() => {
      const ms = performance.now() - startedAt.current;
      setElapsed(ms);
      if (ms >= MAX_MS) void send();
    }, 200);
    return () => clearInterval(id);
  }, [recording, send]);

  useEffect(() => () => rec.current?.cancel(), []);

  // Space: start / send. Enter: send. Esc: cancel.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      // e.target can be the document itself (no .closest), e.g. keys pressed with nothing focused.
      if (e.target instanceof Element && e.target.closest("input, textarea, select, [contenteditable='true']")) return;
      // Another modal on top (e.g. the voice download) owns the keyboard.
      const modals = Array.from(document.querySelectorAll('[aria-modal="true"]'));
      if (modals.some((m) => !m.contains(root.current))) return;
      if (e.code === "Space") {
        e.preventDefault(); // also stops Space from "clicking" a focused button
        if (starting.current) return; // mic still opening: ignore the impatient second press
        // A second press right after the mic opened is a double press, not "send".
        if (rec.current) performance.now() - startedAt.current > 500 && void send();
        else if (!disabled) void start();
      } else if (e.key === "Enter" && rec.current) {
        e.preventDefault();
        void send();
      } else if (e.key === "Escape" && rec.current) {
        e.preventDefault();
        cancel();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [disabled, start, send, cancel]);

  const mm = Math.floor(elapsed / 60000);
  const ss = String(Math.floor((elapsed % 60000) / 1000)).padStart(2, "0");

  return (
    <div ref={root} className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex flex-col items-center gap-2 bg-gradient-to-t from-surface via-surface/90 to-transparent px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-10">
      <AnimatePresence>
        {error && (
          <motion.p initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="pointer-events-auto rounded-full border border-line bg-elevated px-3 py-1.5 text-xs text-rose-300">
            {t(error)}
          </motion.p>
        )}
      </AnimatePresence>

      <motion.div layout className="pointer-events-auto flex h-16 items-center rounded-full border border-line bg-elevated/95 px-2 shadow-2xl shadow-black/50 backdrop-blur">
        {recording ? (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex w-[min(86vw,420px)] items-center gap-3">
            <button onClick={cancel} aria-label={t("rec.cancelAria")} title={t("rec.cancelTitle")} className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-zinc-400 transition hover:bg-white/5 hover:text-white">
              <X className="h-5 w-5" />
            </button>
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <span className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-rose-500" />
              <span className="w-10 shrink-0 text-sm tabular-nums text-zinc-300">{mm}:{ss}</span>
              <div className="min-w-0 flex-1"><Visualizer analyser={analyser} /></div>
            </div>
            <div className="relative">
              <span className="absolute inset-0 animate-ring rounded-full bg-accent/50" />
              <button onClick={send} aria-label={t("rec.sendAria")} title={t("rec.sendTitle")} className="relative flex h-12 w-12 items-center justify-center rounded-full bg-accent text-white transition hover:bg-indigo-500">
                <Check className="h-5 w-5" />
              </button>
            </div>
          </motion.div>
        ) : (
          <button
            onClick={start}
            disabled={disabled || opening}
            className="flex h-12 items-center gap-3 rounded-full bg-accent pl-4 pr-6 text-sm font-medium text-white transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {opening ? <Loader2 className="h-5 w-5 animate-spin" /> : <Mic className="h-5 w-5" />}
            {opening ? t("rec.opening") : disabled ? t("rec.teacherReplying") : t("rec.tapToTalk")}
            {!disabled && !opening && <kbd className={`${KBD} hidden border-white/30 text-white/80 sm:inline-block`}>{t("rec.space")}</kbd>}
          </button>
        )}
      </motion.div>

      {/* Keyboard hints: desktop only (sm+), where a keyboard is likely. */}
      {recording && (
        <p className="hidden items-center gap-3 text-[11px] text-zinc-500 sm:flex">
          <span><kbd className={KBD}>Esc</kbd> {t("rec.cancel")}</span>
          <span><kbd className={KBD}>Enter</kbd> {t("rec.or")} <kbd className={KBD}>{t("rec.space")}</kbd> {t("rec.send")}</span>
        </p>
      )}
    </div>
  );
}
