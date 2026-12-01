"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { VoiceRecorder } from "@/lib/recorder";
import { usePlayer } from "@/store/player";

export type MicError = "rec.unsupported" | "rec.micDenied" | "rec.micFailed";

/**
 * One mic recording at a time: `start` opens the mic (stopping any playing audio), `stop` returns the recording,
 * `cancel` drops it. A recording still open on unmount is cancelled.
 */
export function useVoiceRecorder() {
  const rec = useRef<VoiceRecorder | null>(null);
  const starting = useRef(false);
  const stopping = useRef(false);
  const [opening, setOpening] = useState(false); // waiting for the mic: show it, so nobody presses twice
  const [recording, setRecording] = useState(false);
  const [analyser, setAnalyser] = useState<AnalyserNode | null>(null);

  const clear = () => {
    rec.current = null;
    setRecording(false);
    setAnalyser(null);
  };

  /** Resolves to an i18n error key, or null once recording (or when a recording is already open or opening). */
  const start = useCallback(async (): Promise<MicError | null> => {
    if (rec.current || starting.current) return null; // a fast double press must not open two mics
    if (!VoiceRecorder.supported()) return "rec.unsupported";
    usePlayer.getState().stop();
    starting.current = true;
    setOpening(true);
    try {
      const r = new VoiceRecorder();
      await r.start();
      rec.current = r;
      setAnalyser(r.analyser);
      setRecording(true);
      return null;
    } catch (e) {
      const denied = e instanceof DOMException && (e.name === "NotAllowedError" || e.name === "SecurityError");
      return denied ? "rec.micDenied" : "rec.micFailed";
    } finally {
      starting.current = false;
      setOpening(false);
    }
  }, []);

  /** The finished recording; null when nothing is recording or a stop is already under way. Rejects if the recorder fails. */
  const stop = useCallback(async () => {
    const r = rec.current;
    if (!r || stopping.current) return null;
    stopping.current = true;
    try {
      return await r.stop();
    } finally {
      stopping.current = false;
      clear();
    }
  }, []);

  const cancel = useCallback(() => {
    rec.current?.cancel();
    clear();
  }, []);

  useEffect(() => () => rec.current?.cancel(), []);

  return { start, stop, cancel, opening, recording, analyser };
}
