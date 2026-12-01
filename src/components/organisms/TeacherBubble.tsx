"use client";
import { useState } from "react";
import { Languages } from "lucide-react";
import { motion } from "framer-motion";
import type { TeacherId } from "@/config/teachers";
import { getTtsSource } from "@/lib/ttsClient";
import { teacherAudioId } from "@/lib/turn";
import { useChat, useTeacher, type TeacherMessage } from "@/store/chat";
import { Avatar } from "@/components/atoms/Avatar";
import { Karaoke } from "@/components/atoms/Karaoke";
import { PlayButton } from "@/components/atoms/PlayButton";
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
        <div className={`mb-1.5 text-[11px] font-semibold uppercase tracking-wide ${t.accentText}`}>{t.name}</div>

        {msg.status === "pending" ? (
          <div className="flex items-center gap-1 py-2" aria-label={tr("teacher.replying")}>
            {[0, 1, 2].map((i) => (
              <span key={i} className="h-1.5 w-1.5 animate-pulse rounded-full bg-zinc-500" style={{ animationDelay: `${i * 150}ms` }} />
            ))}
          </div>
        ) : (
          <>
            <p data-speak data-speak-teacher={teacherId} className="text-[15px] leading-relaxed text-zinc-100">
              <Karaoke text={msg.text} audioId={audioId} />
            </p>
            {translationVisible && <p className="mt-2 border-t border-line pt-2 text-sm italic text-zinc-400">{msg.translation}</p>}
            <div className="mt-3 flex items-center gap-2">
              <PlayButton variant="icon" audioId={audioId} resolveUrl={() => getTtsSource(teacherId, msg.text)} />
              <button
                type="button"
                onClick={() => setShowOne((v) => !v)}
                aria-pressed={showOne}
                className={`inline-flex h-7 items-center gap-1.5 rounded-full border border-line px-2.5 text-xs text-zinc-400 transition hover:bg-white/5 ${
                  showOne || showAll ? "bg-white/5 text-zinc-200" : ""
                }`}
              >
                <Languages className="h-3.5 w-3.5" /> PT
              </button>
            </div>
          </>
        )}
      </div>
    </motion.div>
  );
}
