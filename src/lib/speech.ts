"use client";
import type { TeacherId } from "@/config/teachers";
import { teacherById } from "@/store/chat";

let voicesPromise: Promise<SpeechSynthesisVoice[]> | null = null;

export function speechSupported() {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

function loadVoices(): Promise<SpeechSynthesisVoice[]> {
  voicesPromise ??= new Promise((resolve) => {
    const synth = window.speechSynthesis;
    const now = synth.getVoices();
    if (now.length) return resolve(now);
    const done = () => resolve(synth.getVoices());
    synth.addEventListener("voiceschanged", done, { once: true });
    setTimeout(done, 1500); // some browsers never fire the event
  });
  return voicesPromise;
}

const norm = (l: string) => l.replace("_", "-").toLowerCase();

/** Best installed voice for a teacher: preferred names first, then accent match, then any English. */
export async function pickVoice(teacherId: TeacherId): Promise<SpeechSynthesisVoice | null> {
  const t = teacherById(teacherId);
  const voices = await loadVoices();
  const lang = norm(t.voice.languageCode);
  const score = (v: SpeechSynthesisVoice) => {
    let s = 0;
    const idx = t.localVoice.preferred.findIndex((p) => v.name.toLowerCase().includes(p.toLowerCase()));
    if (idx >= 0) s += 100 - idx * 5;
    if (norm(v.lang) === lang) s += 40;
    else if (norm(v.lang).startsWith("en")) s += 5;
    if (/premium|enhanced|natural/i.test(v.name)) s += 15;
    if (v.localService) s += 2;
    return s;
  };
  return [...voices].sort((a, b) => score(b) - score(a))[0] ?? null;
}
