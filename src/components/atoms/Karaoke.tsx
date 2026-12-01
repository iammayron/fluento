"use client";
import { useEffect, useMemo, useRef } from "react";
import { cn } from "@/lib/cn";
import { markWords } from "@/lib/wordHighlight";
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
  const activeIdx = progress < 0 ? -1 : cum.findIndex((c) => progress < c);
  const ref = useRef<HTMLSpanElement>(null);

  // Only the playing Karaoke touches the "active" slot, so idle ones never clear it.
  useEffect(() => {
    const el = activeIdx >= 0 ? ref.current?.querySelectorAll("[data-word]")[activeIdx] : null;
    if (!el) return;
    markWords("active", el);
    return () => markWords("active", null);
  }, [activeIdx]);

  return (
    <span ref={ref} className={className}>
      {words.map((w, i) => {
        const active = i === activeIdx;
        const done = progress >= 0 && progress >= cum[i];
        return (
          <span key={i}>
            <span
              data-word
              className={cn("cursor-pointer", active ? "text-white" : done && "text-fg-muted")}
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
