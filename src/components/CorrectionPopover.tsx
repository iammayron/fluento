"use client";
import { useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { motion } from "framer-motion";
import type { TeacherId } from "@/config/teachers";
import { getTtsSource } from "@/lib/ttsClient";
import type { DiffSegment } from "@/lib/types";
import { PlayButton } from "./PlayButton";
import { useT, type Key } from "@/i18n";

/** Keyed by the model's (Portuguese) category; the label is shown through `category.<value>`. */
const CAT_STYLE: Record<string, string> = {
  Gramática: "bg-sky-500/15 text-sky-300",
  Pronúncia: "bg-amber-500/15 text-amber-300",
  Vocabulário: "bg-violet-500/15 text-violet-300",
  "Sujeito Oculto": "bg-rose-500/15 text-rose-300",
  Fluência: "bg-teal-500/15 text-teal-300",
};

interface Props {
  segment: DiffSegment;
  anchor: HTMLElement;
  teacherId: TeacherId;
  audioId: string;
  onEnter: () => void;
  onLeave: () => void;
}

const W = 300;

export function CorrectionPopover({ segment, anchor, teacherId, audioId, onEnter, onLeave }: Props) {
  const t = useT();
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);

  useLayoutEffect(() => {
    const r = anchor.getBoundingClientRect();
    const h = ref.current?.offsetHeight ?? 180;
    const left = Math.max(8, Math.min(window.innerWidth - W - 8, r.left + r.width / 2 - W / 2));
    const below = r.bottom + 8;
    const top = below + h > window.innerHeight - 8 ? Math.max(8, r.top - h - 8) : below;
    setPos({ left, top });
  }, [anchor]);

  const phrase = segment.corrected || segment.original;

  return createPortal(
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: 4, scale: 0.97 }}
      animate={{ opacity: pos ? 1 : 0, y: 0, scale: 1 }}
      transition={{ duration: 0.14 }}
      onMouseEnter={onEnter}
      onMouseLeave={onLeave}
      style={{ position: "fixed", left: pos?.left ?? 0, top: pos?.top ?? 0, width: W, zIndex: 60 }}
      className="rounded-xl border border-line bg-elevated p-3.5 shadow-2xl shadow-black/60"
      role="dialog"
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${CAT_STYLE[segment.error_category] ?? "bg-zinc-500/15 text-zinc-300"}`}>
          {segment.error_category in CAT_STYLE ? t(`category.${segment.error_category}` as Key) : segment.error_category}
        </span>
        {segment.corrected && (
          <PlayButton
            variant="icon"
            tone="success"
            audioId={audioId}
            label={t("correction.hearCorrect")}
            resolveUrl={() => getTtsSource(teacherId, phrase, true)}
          />
        )}
      </div>

      <div className="mb-2 flex flex-wrap items-center gap-1.5 text-sm">
        <span className="text-rose-400/70 line-through">{segment.original || t("correction.missing")}</span>
        <span className="text-zinc-500">→</span>
        <span className="font-medium text-emerald-400">{segment.corrected || t("correction.remove")}</span>
      </div>

      <p className="text-[13px] leading-relaxed text-zinc-300">{segment.explanation_pt}</p>
    </motion.div>,
    document.body,
  );
}
