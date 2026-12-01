"use client";
import { useMemo } from "react";
import type { TeacherId } from "@/config/teachers";
import { getTtsSource } from "@/lib/ttsClient";
import { myVoiceClip } from "@/lib/myVoice";
import type { DiffSegment, WordTiming } from "@/lib/types";
import { PlayButton } from "@/components/atoms/PlayButton";
import { Popover } from "@/components/molecules/Popover";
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
  /** The student's own recording of the original words (when word timings are available). */
  mine?: { audioKey: string; words: WordTiming[]; i0: number; i1: number };
  onEnter: () => void;
  onLeave: () => void;
}

const W = 300;

export function CorrectionPopover({ segment, anchor, teacherId, audioId, mine, onEnter, onLeave }: Props) {
  const t = useT();
  // Measured once per anchor: Popover re-places whenever the rect object changes.
  const rect = useMemo(() => anchor.getBoundingClientRect(), [anchor]);

  const phrase = segment.corrected || segment.original;

  return (
    <Popover anchor={rect} width={W} onMouseEnter={onEnter} onMouseLeave={onLeave}>
      <span className={`mb-2.5 inline-block rounded-md px-2 py-0.5 text-2xs font-semibold ${CAT_STYLE[segment.error_category] ?? "bg-fg-faint/15 text-fg-muted"}`}>
        {segment.error_category in CAT_STYLE ? t(`category.${segment.error_category}` as Key) : segment.error_category}
      </span>

      {/* Each play button sits in front of what it plays: the student's own words, then the correction. */}
      <div className="mb-2.5 space-y-1.5 text-sm">
        <div className="flex items-center gap-2">
          {mine ? (
            <PlayButton
              variant="icon"
              audioId={`${audioId}:mine`}
              label={t("correction.hearMine")}
              resolveUrl={async () => {
                const clip = await myVoiceClip(mine.audioKey, mine.words, mine.i0, mine.i1);
                if (!clip) throw new Error("clip unavailable");
                return clip;
              }}
            />
          ) : (
            <span className="w-7 shrink-0" aria-hidden />
          )}
          <span className="text-error/70 line-through">{segment.original || t("correction.missing")}</span>
        </div>
        <div className="flex items-center gap-2">
          {segment.corrected ? (
            <PlayButton variant="icon" tone="success" audioId={audioId} label={t("correction.hearCorrect")} resolveUrl={() => getTtsSource(teacherId, phrase, true)} />
          ) : (
            <span className="w-7 shrink-0" aria-hidden />
          )}
          <span className="font-medium text-correct">{segment.corrected || t("correction.remove")}</span>
        </div>
      </div>

      <p className="text-[13px] leading-relaxed text-fg-muted">{segment.explanation_pt}</p>
    </Popover>
  );
}
