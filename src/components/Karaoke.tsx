"use client";
import { useMemo } from "react";
import { usePlayer } from "@/store/player";

/** Estimated per-word timing: weight by length, with a bit extra after punctuation. */
function weights(words: string[]): number[] {
  return words.map((w) => w.replace(/[^\p{L}\p{N}']/gu, "").length + 2 + (/[.!?]$/.test(w) ? 3 : /[,;:]$/.test(w) ? 1.5 : 0));
}

export function Karaoke({ text, audioId, className = "" }: { text: string; audioId: string; className?: string }) {
  const progress = usePlayer((s) => (s.playingId === audioId ? s.progress : -1));
  const words = useMemo(() => text.split(/\s+/).filter(Boolean), [text]);
  const cum = useMemo(() => {
    const w = weights(words);
    const total = w.reduce((a, b) => a + b, 0);
    let acc = 0;
    return w.map((x) => (acc += x) / total);
  }, [words]);

  return (
    <span className={className}>
      {words.map((w, i) => {
        const start = i === 0 ? 0 : cum[i - 1];
        const active = progress >= 0 && progress >= start && progress < cum[i];
        const done = progress >= 0 && progress >= cum[i];
        return (
          <span key={i}>
            <span
              data-word
              className={`word ${active ? "bg-indigo-500/35 text-white" : done ? "text-zinc-300" : ""}`}
            >
              {w}
            </span>
            {i < words.length - 1 ? " " : ""}
          </span>
        );
      })}
    </span>
  );
}
