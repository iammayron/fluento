"use client";
import { SkipForward } from "lucide-react";
import type { Teacher } from "@/config/teachers";
import { getTtsSource } from "@/lib/ttsClient";
import { useT } from "@/i18n";
import { Avatar } from "@/components/atoms/Avatar";
import { Card } from "@/components/atoms/Card";
import { PlayButton } from "@/components/atoms/PlayButton";
import { TranslationToggle } from "@/components/molecules/TranslationToggle";

/** One question in the teacher's bubble (listen, PT translation) and the skip button. The recorder sits below, in PlacementTest. */
export function PlacementQuestion({
  teacher,
  index,
  question,
  showPt,
  onTogglePt,
  onSkip,
}: {
  teacher: Teacher;
  index: number;
  question: { en: string; pt: string };
  showPt: boolean;
  onTogglePt: () => void;
  onSkip: () => void;
}) {
  const tx = useT();
  return (
    <div className="space-y-4">
      <div className="flex items-start gap-3">
        <Avatar teacher={teacher} size={40} />
        <Card className="flex-1 rounded-tl-md p-4">
          <div className={`mb-1.5 text-2xs font-semibold uppercase tracking-wide ${teacher.accentText}`}>{teacher.name}</div>
          <p className="text-[17px] leading-relaxed">{question.en}</p>
          {showPt && <p className="mt-2 text-sm text-fg-subtle">{question.pt}</p>}
          <div className="mt-3 flex items-center gap-2">
            <PlayButton audioId={`placement:${index}`} label={tx("play.listen")} resolveUrl={() => getTtsSource(teacher.id, question.en)} />
            <TranslationToggle pressed={showPt} onToggle={onTogglePt} />
          </div>
        </Card>
      </div>
      <div className="text-center">
        {/* Deliberately stronger border than a secondary button: it's the way out of a question you can't answer. */}
        <button
          onClick={onSkip}
          className="inline-flex h-9 items-center gap-2 rounded-full border border-fg-faint bg-elevated px-4 text-sm font-medium text-fg transition hover:border-fg-subtle hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <SkipForward className="h-4 w-4" /> {tx("placement.skip")}
        </button>
      </div>
    </div>
  );
}
