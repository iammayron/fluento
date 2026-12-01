"use client";
import { useRef, useState } from "react";
import { Mic, MessageSquarePlus, Send, Square, Trash2, X } from "lucide-react";
import type { TeacherId } from "@/config/teachers";
import { VoiceRecorder } from "@/lib/recorder";
import { recheckTurn } from "@/lib/turn";
import { usePlayer } from "@/store/player";
import { useT } from "@/i18n";

/** "Adicionar contexto": type or record a note (e.g. "a three é E3") and re-check this turn with it. */
export function ContextNote({
  messageId,
  disabled,
  onOpenChange,
}: {
  teacherId: TeacherId;
  messageId: string;
  disabled: boolean;
  /** Lets the bubble disable its play buttons while a note is being written or recorded. */
  onOpenChange?: (open: boolean) => void;
}) {
  const t = useT();
  const [open, setOpenState] = useState(false);
  const setOpen = (v: boolean) => {
    setOpenState(v);
    onOpenChange?.(v);
  };
  const [text, setText] = useState("");
  const [audio, setAudio] = useState<Blob | null>(null);
  const [recording, setRecording] = useState(false);
  const [err, setErr] = useState("");
  const rec = useRef<VoiceRecorder | null>(null);

  const toggleRecord = async () => {
    setErr("");
    if (recording) {
      const r = rec.current;
      rec.current = null;
      setRecording(false);
      if (r) setAudio((await r.stop()).blob);
      return;
    }
    if (!VoiceRecorder.supported()) return setErr(t("rec.unsupported"));
    usePlayer.getState().stop();
    try {
      const r = new VoiceRecorder();
      await r.start();
      rec.current = r;
      setRecording(true);
    } catch {
      setErr(t("rec.micDenied"));
    }
  };

  const reset = () => {
    setOpen(false);
    setText("");
    setAudio(null);
    setErr("");
  };
  const send = () => {
    if (recording || (!text.trim() && !audio)) return;
    void recheckTurn(messageId, { text, audio: audio ?? undefined });
    reset();
  };
  /** Close without re-checking: drop the note and stop a voice note that is still recording. */
  const cancel = () => {
    rec.current?.cancel();
    rec.current = null;
    setRecording(false);
    reset();
  };

  if (!open) {
    return (
      <button
        onClick={() => {
          usePlayer.getState().stop(); // writing or recording a note while audio plays is confusing
          setOpen(true);
        }}
        disabled={disabled}
        className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs text-zinc-400 transition hover:bg-white/5 hover:text-zinc-200 disabled:opacity-40"
      >
        <MessageSquarePlus className="h-3.5 w-3.5" /> {t("context.add")}
      </button>
    );
  }

  return (
    <div className="mt-3 w-full rounded-xl border border-line bg-surface p-2.5">
      <p className="mb-2 text-[11px] text-zinc-500">
        {t("context.hint")}
      </p>
      <div className="flex items-center gap-2">
        <input
          autoFocus
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") send();
            if (e.key === "Escape") cancel();
          }}
          placeholder={audio ? t("context.voiceRecorded") : t("context.placeholder")}
          className="min-w-0 flex-1 rounded-lg border border-line bg-elevated px-3 py-2 text-sm text-zinc-200 outline-none placeholder:text-zinc-600 focus:border-indigo-500"
        />
        {audio && !recording ? (
          <button onClick={() => setAudio(null)} aria-label={t("context.deleteVoice")} className="rounded-lg p-2 text-zinc-400 hover:bg-white/5">
            <Trash2 className="h-4 w-4" />
          </button>
        ) : (
          <button
            onClick={toggleRecord}
            aria-label={recording ? t("context.stopRecording") : t("context.recordVoice")}
            className={`rounded-lg p-2 transition ${recording ? "animate-pulse bg-rose-500/20 text-rose-300" : "text-zinc-400 hover:bg-white/5"}`}
          >
            {recording ? <Square className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
          </button>
        )}
        <button
          onClick={send}
          disabled={recording || (!text.trim() && !audio)}
          aria-label={t("context.recheck")}
          className="rounded-lg bg-accent p-2 text-white transition disabled:opacity-30"
        >
          <Send className="h-4 w-4" />
        </button>
        <button onClick={cancel} aria-label={t("common.cancel")} title={t("common.cancel")} className="rounded-lg bg-rose-600 p-2 text-white transition hover:bg-rose-500">
          <X className="h-4 w-4" />
        </button>
      </div>
      {err && <p className="mt-1.5 text-[11px] text-rose-300">{err}</p>}
    </div>
  );
}
