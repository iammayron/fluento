"use client";
import { useState } from "react";
import { AlertCircle, CheckCircle2, Languages, Loader2, Mic } from "lucide-react";
import { motion } from "framer-motion";
import type { TeacherId } from "@/config/teachers";
import { getBlobUrl } from "@/lib/audioStore";
import { getTtsSource } from "@/lib/ttsClient";
import { useChat, type StudentMessage } from "@/store/chat";
import { ContextNote } from "./ContextNote";
import { DiffTranscript } from "./DiffTranscript";
import { Karaoke } from "./Karaoke";
import { PlayButton } from "./PlayButton";
import { useT } from "@/i18n";

function Shimmer() {
  const t = useT();
  return (
    <div className="space-y-2" aria-label={t("student.analyzing")}>
      {[88, 64].map((w) => (
        <div key={w} className="relative h-3.5 overflow-hidden rounded bg-white/5" style={{ width: `${w}%` }}>
          <div className="absolute inset-0 -translate-x-full animate-shimmer bg-gradient-to-r from-transparent via-white/10 to-transparent" />
        </div>
      ))}
      <p className="pt-1 text-xs text-zinc-500">{t("student.listening")}</p>
    </div>
  );
}

export function StudentBubble({ msg, teacherId }: { msg: StudentMessage; teacherId: TeacherId }) {
  const t = useT();
  const ready = msg.status === "ready";
  const hasErrors = msg.segments?.some((s) => s.type !== "unchanged") ?? false;
  const correctedId = `c:${msg.id}`;
  const secs = Math.max(1, Math.round(msg.durationMs / 1000));
  const showAll = useChat((s) => s.showTranslations);
  const [showOne, setShowOne] = useState(false);

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="flex justify-end">
      <div className="w-full max-w-[92%] rounded-2xl rounded-br-md border border-line bg-elevated p-4 sm:max-w-[85%]">
        <div className="mb-2.5 flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wide text-zinc-500">
          <Mic className="h-3 w-3" /> {t("student.you")} · {secs}s
        </div>

        {msg.status === "pending" &&
          (msg.liveTranscript ? (
            // The teacher already answered: show what they said while the corrections are worked out.
            <div>
              <p className="text-[15px] leading-8 text-zinc-100">{msg.liveTranscript}</p>
              <p className="mt-1 flex items-center gap-1.5 text-xs text-zinc-500">
                <Loader2 className="h-3.5 w-3.5 animate-spin" /> {t("student.checking")}
              </p>
            </div>
          ) : (
            <Shimmer />
          ))}

        {msg.status === "error" && (
          <p className="flex items-center gap-2 text-sm text-rose-300">
            <AlertCircle className="h-4 w-4 shrink-0" /> {msg.error}
          </p>
        )}

        {/* data-speak*: click or select words to hear them (WordSpeaker); data-speak-msg enables "Minha voz". */}
        {ready && msg.segments && (
          <div data-speak data-speak-teacher={teacherId} data-speak-msg={msg.id}>
            <DiffTranscript segments={msg.segments} teacherId={teacherId} messageId={msg.id} timedWords={msg.words?.length ?? 0} />
          </div>
        )}

        {ready && !hasErrors && msg.segments && msg.segments.length > 0 && (
          <p className="mt-2 flex items-center gap-1.5 text-xs text-emerald-400">
            <CheckCircle2 className="h-3.5 w-3.5" /> {t("student.perfect")}
          </p>
        )}

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <PlayButton
            audioId={`u:${msg.id}`}
            label={t("student.myVoice")}
            resolveUrl={async () => {
              const u = await getBlobUrl(msg.audioKey);
              if (!u) throw new Error("missing audio");
              return { kind: "url" as const, url: u };
            }}
          />
          <PlayButton
            tone="success"
            audioId={correctedId}
            label={hasErrors ? t("student.corrected") : t("student.hearTeacher")}
            disabled={!ready || !msg.correctedSentence}
            resolveUrl={() => getTtsSource(teacherId, msg.correctedSentence ?? "")}
          />
          {msg.translation && (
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
          )}
          <ContextNote teacherId={teacherId} messageId={msg.id} disabled={msg.status === "pending"} />
        </div>

        {msg.context && (
          <p className="mt-2 text-[11px] text-zinc-500">
            {t("student.recheckedWith")} <span className="text-zinc-400">{msg.context}</span>
          </p>
        )}

        {ready && msg.correctedSentence && hasErrors && (
          <div className="mt-3 border-t border-line pt-3">
            <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-zinc-500">{t("student.corrected")}</p>
            <p data-speak data-speak-teacher={teacherId} className="text-sm leading-relaxed text-zinc-300">
              <Karaoke text={msg.correctedSentence} audioId={correctedId} />
            </p>
          </div>
        )}

        {ready && msg.translation && (showAll || showOne) && (
          <p className="mt-3 border-t border-line pt-3 text-sm italic text-zinc-400">{msg.translation}</p>
        )}
      </div>
    </motion.div>
  );
}
