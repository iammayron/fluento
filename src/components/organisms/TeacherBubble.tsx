"use client";
import { useState } from "react";
import { motion } from "framer-motion";
import type { TeacherId } from "@/config/teachers";
import { getTtsSource } from "@/lib/ttsClient";
import { teacherAudioId } from "@/lib/turn";
import { useChat, useTeacher, type TeacherMessage } from "@/store/chat";
import { Avatar } from "@/components/atoms/Avatar";
import { Karaoke } from "@/components/atoms/Karaoke";
import { PlayButton } from "@/components/atoms/PlayButton";
import { TranslationToggle } from "@/components/molecules/TranslationToggle";
import { useT } from "@/i18n";

export function TeacherBubble({ msg, teacherId }: { msg: TeacherMessage; teacherId: TeacherId }) {
  const t = useTeacher(teacherId);
  const tr = useT();
  const showAll = useChat((s) => s.showTranslations);
  const [showOne, setShowOne] = useState(false);
  const audioId = teacherAudioId(msg.id);
  const translationVisible = (showAll || showOne) && msg.translation;

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="flex items-start gap-3">
      <Avatar teacher={t} size={32} />
      <div className="max-w-[88%] rounded-2xl rounded-tl-md border border-line bg-panel p-4">
        <div className={`mb-1.5 text-2xs font-semibold uppercase tracking-wide ${t.accentText}`}>{t.name}</div>

        {msg.status === "pending" ? (
          <div className="flex items-center gap-1 py-2" aria-label={tr("teacher.replying")}>
            {[0, 1, 2].map((i) => (
              <span key={i} className="h-1.5 w-1.5 animate-pulse rounded-full bg-fg-faint" style={{ animationDelay: `${i * 150}ms` }} />
            ))}
          </div>
        ) : (
          <>
            <p data-speak data-speak-teacher={teacherId} className="text-[15px] leading-relaxed text-fg">
              <Karaoke text={msg.text} audioId={audioId} />
            </p>
            {translationVisible && <p className="mt-2 border-t border-line pt-2 text-sm italic text-fg-subtle">{msg.translation}</p>}
            <div className="mt-3 flex items-center gap-2">
              <PlayButton variant="icon" audioId={audioId} resolveUrl={() => getTtsSource(teacherId, msg.text)} />
              <TranslationToggle pressed={showOne} showing={showOne || showAll} onToggle={() => setShowOne((v) => !v)} />
            </div>
          </>
        )}
      </div>
    </motion.div>
  );
}
