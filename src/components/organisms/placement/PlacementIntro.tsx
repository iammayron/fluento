"use client";
import { ArrowRight } from "lucide-react";
import type { Teacher } from "@/config/teachers";
import { getTtsSource } from "@/lib/ttsClient";
import { useT } from "@/i18n";
import { Avatar } from "@/components/atoms/Avatar";
import { Button } from "@/components/atoms/Button";
import { PlayButton } from "@/components/atoms/PlayButton";
import { TeacherRow } from "@/components/molecules/TeacherRow";

/** A short line in the teacher's voice: enough to hear the accent. */
export const accentSample = (t: { name: string; city: string }) => `Hi! I'm ${t.name}, from ${t.city}. It's really nice to meet you.`;

/** Intro screen: what the test is, and which teacher (accent) runs it. */
export function PlacementIntro({
  teacher,
  teachers,
  total,
  onPick,
  onStart,
}: {
  teacher: Teacher;
  teachers: Teacher[];
  total: number;
  onPick: (id: string) => void;
  onStart: () => void;
}) {
  const tx = useT();
  return (
    <div className="space-y-5 text-center">
      <div className="flex justify-center">
        <Avatar teacher={teacher} size={88} />
      </div>
      <h1 className="text-xl font-semibold">{tx("placement.introTitle")}</h1>
      <p className="text-sm leading-relaxed text-fg-subtle">{tx("placement.intro", { name: teacher.name, n: total })}</p>

      <div className="text-left">
        <p className="mb-2 text-xs font-medium text-fg-muted">{tx("placement.chooseAccent")}</p>
        <div className="grid gap-2 sm:grid-cols-2">
          {teachers.map((t) => {
            const active = t.id === teacher.id;
            return (
              <div
                key={t.id}
                role="button"
                tabIndex={0}
                aria-pressed={active}
                onClick={() => onPick(t.id)}
                onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && onPick(t.id)}
                className={`flex cursor-pointer items-center rounded-xl border p-2.5 outline-none transition focus-visible:ring-2 focus-visible:ring-accent ${
                  active ? "border-accent bg-accent/10" : "border-line bg-elevated hover:bg-white/5"
                }`}
              >
                <TeacherRow
                  teacher={t}
                  avatarSize={36}
                  subtitle={`${t.city}, ${t.country}`}
                  trailing={
                    // Stop the click from also selecting, so you can compare accents freely.
                    <div onClick={(e) => e.stopPropagation()}>
                      <PlayButton
                        variant="icon"
                        audioId={`accent:${t.id}`}
                        label={tx("placement.hearAccent", { name: t.name })}
                        resolveUrl={() => getTtsSource(t.id, accentSample(t))}
                      />
                    </div>
                  }
                />
              </div>
            );
          })}
        </div>
      </div>
      <Button pill onClick={onStart}>
        {tx("placement.start")} <ArrowRight className="h-4 w-4" />
      </Button>
    </div>
  );
}
