"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import type { TeacherId } from "@/config/teachers";
import type { DiffSegment } from "@/lib/types";
import { CorrectionPopover } from "./CorrectionPopover";
import { useT } from "@/i18n";

interface Props {
  segments: DiffSegment[];
  teacherId: TeacherId;
  messageId: string;
  /** How many words have timings in the recording (0 = none: "Minha voz" unavailable). */
  timedWords?: number;
}

const words = (s: string) => s.split(/\s+/).filter(Boolean);

export function DiffTranscript({ segments, teacherId, messageId, timedWords }: Props) {
  const tr = useT();
  const [open, setOpen] = useState<{ index: number; el: HTMLElement } | null>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const cancelClose = useCallback(() => clearTimeout(closeTimer.current), []);
  const scheduleClose = useCallback(() => {
    clearTimeout(closeTimer.current);
    closeTimer.current = setTimeout(() => setOpen(null), 180);
  }, []);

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

  useEffect(() => () => clearTimeout(closeTimer.current), []);

  // Index of each segment's first spoken word in the transcript, so "Minha voz" can find it in the recording.
  // Only trusted when the segments' words add up to the word timings (otherwise no data-w: teacher voice only).
  const offsets: number[] = [];
  let total = 0;
  for (const s of segments) {
    offsets.push(total);
    total += words(s.original).length;
  }
  const aligned = !!timedWords && total === timedWords;
  const Spoken = ({ text, from }: { text: string; from: number }) => (
    <>
      {words(text).map((w, j) => (
        <span key={j}>
          <span data-word data-w={aligned ? from + j : undefined} className="cursor-pointer">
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
        if (seg.type === "unchanged") return <Spoken key={i} text={seg.original} from={offsets[i]} />;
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
              if (window.matchMedia("(hover: hover)").matches) {
                cancelClose();
                setOpen({ index: i, el: e.currentTarget });
              }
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
                  <span key={j} data-word data-w={aligned ? offsets[i] + j : undefined}>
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
            onEnter={cancelClose}
            onLeave={scheduleClose}
          />
        )}
      </AnimatePresence>
    </p>
  );
}
