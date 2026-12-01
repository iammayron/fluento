"use client";
import { create } from "zustand";
import { teacherById, useChat } from "@/store/chat";
import { pickVoice, speechSupported } from "@/lib/speech";
import type { PlaySource } from "@/lib/ttsClient";

/** Sends playback to the chosen speaker ("" = system default). Browsers without setSinkId keep the default. */
async function applySpeaker(el: HTMLAudioElement) {
  const id = useChat.getState().speakerId;
  const sink = el as HTMLAudioElement & { sinkId?: string; setSinkId?: (id: string) => Promise<void> };
  if (sink.setSinkId && sink.sinkId !== id) await sink.setSinkId(id).catch(() => {});
}

/** The placement test is graded at normal speed, so the chat speed setting doesn't apply there. */
const rate = () => {
  const s = useChat.getState();
  return s.placementOpen ? 1 : s.playbackRate;
};

interface PlayerState {
  playingId: string | null;
  loadingId: string | null;
  progress: number; // 0..1 of the current clip
  toggle: (id: string, resolve: () => Promise<PlaySource>) => Promise<void>;
  stop: () => void;
}

let audio: HTMLAudioElement | null = null;
let raf = 0;
let token = 0;

export const usePlayer = create<PlayerState>((set, get) => {
  const halt = () => {
    cancelAnimationFrame(raf);
    audio?.pause();
    if (speechSupported()) window.speechSynthesis.cancel();
    set({ playingId: null, loadingId: null, progress: 0 });
  };

  const playUrl = async (src: Extract<PlaySource, { kind: "url" }>, mine: number, id: string) => {
    const el = (audio ??= new Audio());
    el.src = src.url;
    el.playbackRate = rate(); // pitch is preserved by default
    await applySpeaker(el);
    el.onended = () => mine === token && halt();
    el.onerror = () => mine === token && halt();
    if (src.start != null) {
      if (el.readyState < 1) await new Promise((r) => el.addEventListener("loadedmetadata", r, { once: true }));
      el.currentTime = src.start;
    }
    await el.play();
    if (mine !== token) return;
    set({ playingId: id, loadingId: null, progress: 0 });
    const from = src.start ?? 0;
    const tick = () => {
      const to = src.end ?? el.duration;
      if (src.end != null && el.currentTime >= src.end) return halt(); // end of the clip
      if (to > from) set({ progress: Math.min(1, (el.currentTime - from) / (to - from)) });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
  };

  const playSpeech = async (src: Extract<PlaySource, { kind: "speech" }>, mine: number, id: string) => {
    if (!speechSupported()) throw new Error("no speech");
    const voice = await pickVoice(src.teacherId);
    if (mine !== token) return;
    const t = teacherById(src.teacherId);
    const u = new SpeechSynthesisUtterance(src.text);
    if (voice) u.voice = voice;
    u.lang = voice?.lang ?? t.voice.languageCode;
    u.rate = Math.min(2.5, Math.max(0.25, (src.slow ? 0.85 : 1) * rate()));

    let sawBoundary = false;
    const started = performance.now();
    const estMs = (src.text.length / 14) * 1000 / u.rate; // ~14 chars/sec fallback estimate
    u.onboundary = (e) => {
      if (mine !== token) return;
      sawBoundary = true;
      set({ progress: Math.min(1, e.charIndex / src.text.length) });
    };
    u.onend = () => mine === token && halt();
    u.onerror = () => mine === token && halt(); // includes autoplay "not-allowed"

    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
    set({ playingId: id, loadingId: null, progress: 0 });
    const tick = () => {
      if (!sawBoundary) set({ progress: Math.min(0.97, (performance.now() - started) / estMs) });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
  };

  return {
    playingId: null,
    loadingId: null,
    progress: 0,
    stop: () => {
      token++;
      halt();
    },
    toggle: async (id, resolve) => {
      const s = get();
      if (s.playingId === id || s.loadingId === id) {
        token++;
        halt();
        return;
      }
      const mine = ++token;
      halt();
      set({ loadingId: id });
      try {
        const src = await resolve();
        if (mine !== token) return;
        if (src.kind === "url") await playUrl(src, mine, id);
        else await playSpeech(src, mine, id);
      } catch {
        if (mine === token) halt();
      }
    },
  };
});

// Changing the speed applies right away, even in the middle of a clip.
useChat.subscribe((s, prev) => {
  if (audio && (s.playbackRate !== prev.playbackRate || s.placementOpen !== prev.placementOpen)) audio.playbackRate = rate();
});

// A new speaker applies right away, even to a clip that is already playing.
useChat.subscribe((s, prev) => {
  if (audio && s.speakerId !== prev.speakerId) void applySpeaker(audio);
});
