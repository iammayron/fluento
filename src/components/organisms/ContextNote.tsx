"use client";
import { useState } from "react";
import { Mic, MessageSquarePlus, Send, Square, Trash2, X } from "lucide-react";
import type { TeacherId } from "@/config/teachers";
import { useVoiceRecorder } from "@/hooks/useVoiceRecorder";
import { recheckTurn } from "@/lib/turn";
import { usePlayer } from "@/store/player";
import { useT } from "@/i18n";
import { IconButton } from "@/components/atoms/IconButton";
import { Input } from "@/components/atoms/Input";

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
  const [err, setErr] = useState("");
  const voice = useVoiceRecorder();
  const recording = voice.recording;

  const toggleRecord = async () => {
    setErr("");
    if (!recording) {
      const e = await voice.start();
      if (e) setErr(t(e));
      return;
    }
    try {
      const r = await voice.stop();
      if (r) setAudio(r.blob);
    } catch {
      setErr(t("rec.finishFailed"));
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
    voice.cancel();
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
        className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs text-fg-subtle transition hover:bg-white/5 hover:text-fg disabled:opacity-50"
      >
        <MessageSquarePlus className="h-3.5 w-3.5" /> {t("context.add")}
      </button>
    );
  }

  return (
    <div className="mt-3 w-full rounded-xl border border-line bg-surface p-2.5">
      <p className="mb-2 text-2xs text-fg-faint">{t("context.hint")}</p>
      <div className="flex items-center gap-2">
        <Input
          autoFocus
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") send();
            if (e.key === "Escape") cancel();
          }}
          placeholder={audio ? t("context.voiceRecorded") : t("context.placeholder")}
          className="min-w-0 flex-1"
        />
        {audio && !recording ? (
          <IconButton size="md" onClick={() => setAudio(null)} aria-label={t("context.deleteVoice")}>
            <Trash2 className="h-4 w-4" />
          </IconButton>
        ) : (
          <button
            onClick={toggleRecord}
            aria-label={recording ? t("context.stopRecording") : t("context.recordVoice")}
            className={`rounded-lg p-2 transition ${recording ? "animate-pulse bg-error/20 text-error" : "text-fg-subtle hover:bg-white/5 hover:text-fg"}`}
          >
            {recording ? <Square className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
          </button>
        )}
        <button
          onClick={send}
          disabled={recording || (!text.trim() && !audio)}
          aria-label={t("context.recheck")}
          className="rounded-lg bg-accent p-2 text-white transition hover:bg-accent-hover disabled:opacity-50"
        >
          <Send className="h-4 w-4" />
        </button>
        <button onClick={cancel} aria-label={t("common.cancel")} title={t("common.cancel")} className="rounded-lg bg-danger p-2 text-white transition hover:bg-danger-hover">
          <X className="h-4 w-4" />
        </button>
      </div>
      {err && <p className="mt-1.5 text-2xs text-error">{err}</p>}
    </div>
  );
}
