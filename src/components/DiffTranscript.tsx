"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import type { TeacherId } from "@/config/teachers";
import { alignWords } from "@/lib/alignWords";
import type { DiffSegment, WordTiming } from "@/lib/types";
import { CorrectionPopover } from "./CorrectionPopover";
import { useT } from "@/i18n";

interface Props {
  segments: DiffSegment[];
  teacherId: TeacherId;
  messageId: string;
  /** When each word was said in the recording: enables "Minha voz" (word card) and hearing the original in a correction. */
  timed?: WordTiming[];
  audioKey?: string;
}

const words = (s: string) => s.split(/\s+/).filter(Boolean);

export function DiffTranscript({ segments, teacherId, messageId, timed, audioKey }: Props) {
  const tr = useT();
  const [open, setOpen] = useState<{ index: number; el: HTMLElement } | null>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const switchTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  // Moving from a correction to its popover can cross another correction (e.g. on the line below):
  // switching only after a short hover keeps the popover the student is heading for.
  const cancelClose = useCallback(() => {
    clearTimeout(closeTimer.current);
    clearTimeout(switchTimer.current);
  }, []);
  const scheduleClose = useCallback(() => {
    clearTimeout(closeTimer.current);
    clearTimeout(switchTimer.current);
    closeTimer.current = setTimeout(() => setOpen(null), 300);
  }, []);
  const hoverOpen = (index: number, el: HTMLElement) => {
    clearTimeout(closeTimer.current);
    clearTimeout(switchTimer.current);
    if (!open || open.index === index) setOpen({ index, el });
    else switchTimer.current = setTimeout(() => setOpen({ index, el }), 300);
  };

  // Close on outside tap / Escape (mobile + a11y).
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      const t = e.target as HTMLElement;
      if (!t.closest("[data-diff-seg]") && !t.closest("[role=dialog]")) setOpen(null);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(null);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  useEffect(
    () => () => {
      clearTimeout(closeTimer.current);
      clearTimeout(switchTimer.current);
    },
    [],
  );

  // Timing index of every spoken word, per segment (data-w): lets "Minha voz" find it in the recording.
  const segWords = segments.map((s) => words(s.original));
  const flat = alignWords(segWords.flat(), (timed ?? []).map((w) => w.word));
  let cursor = 0;
  const ids = segWords.map((ws) => flat.slice(cursor, (cursor += ws.length)));
  /** The student's own recording of a segment's words, for the correction popover. */
  const mineFor = (i: number) => {
    const known = ids[i].filter((n): n is number => n !== undefined);
    return audioKey && timed && known.length ? { audioKey, words: timed, i0: Math.min(...known), i1: Math.max(...known) } : undefined;
  };
  const Spoken = ({ text, at }: { text: string; at: (number | undefined)[] }) => (
    <>
      {words(text).map((w, j) => (
        <span key={j}>
          <span data-word data-w={at[j]} className="cursor-pointer">
            {w}
          </span>{" "}
        </span>
      ))}
    </>
  );

  if (segments.length === 0) {
    return <p className="text-sm italic text-zinc-500">{tr("diff.empty")}</p>;
  }

  return (
    <p className="text-[15px] leading-8 text-zinc-100">
      {segments.map((seg, i) => {
        if (seg.type === "unchanged") return <Spoken key={i} text={seg.original} at={ids[i]} />;
        const isOpen = open?.index === i;
        return (
          <motion.span
            key={i}
            initial={{ opacity: 0, y: 2 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: Math.min(i * 0.05, 0.5) }}
            data-diff-seg
            tabIndex={0}
            role="button"
            aria-expanded={isOpen}
            onMouseEnter={(e) => {
              if (window.matchMedia("(hover: hover)").matches) hoverOpen(i, e.currentTarget);
            }}
            onMouseLeave={scheduleClose}
            onClick={(e) => {
              const el = e.currentTarget;
              setOpen((o) => (o?.index === i ? null : { index: i, el }));
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                const el = e.currentTarget;
                setOpen((o) => (o?.index === i ? null : { index: i, el }));
              }
            }}
            className={`mr-1 inline-flex cursor-pointer flex-wrap items-baseline gap-1 rounded-md outline-none transition focus-visible:ring-2 focus-visible:ring-indigo-500 ${
              isOpen ? "bg-white/5" : ""
            }`}
          >
            {seg.type === "insertion" ? (
              <span className="text-rose-400/60 line-through opacity-50">{tr("diff.missing")}</span>
            ) : (
              <span className="text-rose-400/80 line-through opacity-50">
                {words(seg.original).map((w, j) => (
                  <span key={j} data-word data-w={ids[i][j]}>
                    {j > 0 ? " " : ""}
                    {w}
                  </span>
                ))}
              </span>
            )}
            {/* Fillers ("um") have nothing to replace them: just the strikethrough. */}
            {seg.corrected && (
              <span data-word className="rounded bg-emerald-500/10 px-1.5 py-0.5 font-medium text-emerald-400">
                {seg.corrected}
              </span>
            )}
          </motion.span>
        );
      })}

      <AnimatePresence>
        {open && segments[open.index] && (
          <CorrectionPopover
            key={open.index}
            segment={segments[open.index]}
            anchor={open.el}
            teacherId={teacherId}
            audioId={`pop:${messageId}:${open.index}`}
            mine={segments[open.index].type === "insertion" ? undefined : mineFor(open.index)}
            onEnter={cancelClose}
            onLeave={scheduleClose}
          />
        )}
      </AnimatePresence>
    </p>
  );
}
