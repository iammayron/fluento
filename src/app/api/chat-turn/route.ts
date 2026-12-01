import { AiUnavailableError, evaluateAudio, quickReply } from "@/lib/gemini";
import { fail, levelOr, readAudio, requireUser, str, withErrors } from "@/lib/http";
import { explainLang } from "@/lib/serverLang";
import { whisperWordTimings } from "@/lib/whisperServer";
import { getTeacher } from "@/lib/teacherStore";
import type { HistoryTurn, TurnEvent } from "@/lib/types";

const aiDown = (e: unknown) => e instanceof AiUnavailableError;

export const runtime = "nodejs";
export const maxDuration = 60;

function parseHistory(v: FormDataEntryValue | null): HistoryTurn[] {
  if (typeof v !== "string") return [];
  try {
    const arr = JSON.parse(v);
    if (!Array.isArray(arr)) return [];
    return arr
      .filter((t) => t && (t.role === "student" || t.role === "teacher") && typeof t.text === "string")
      .map((t) => ({ role: t.role, text: String(t.text).slice(0, 600) }))
      .slice(-10);
  } catch {
    return [];
  }
}

export const POST = withErrors("chat-turn", "Não foi possível processar seu áudio. Tente novamente.", async (req: Request) => {
  const u = await requireUser();
  if (u instanceof Response) return u;
  const form = await req.formData();
  const audio = await readAudio(form, "audio");
  if ("error" in audio) return fail(audio.error, audio.status);
  const teacher = await getTeacher(u.userId, form.get("teacherId"));
  if (!teacher) return fail("Professor inválido.");

  // Optional clarifying note when the student re-checks a turn.
  const noteText = str(form.get("context"), 500);
  const noteAudio = await readAudio(form, "contextAudio", { missing: "", tooBig: "Nota de voz muito longa." });
  if ("error" in noteAudio && noteAudio.status === 413) return fail(noteAudio.error, 413);
  const voiceNote = "data" in noteAudio ? noteAudio : undefined;
  const heard = form.get("heard");
  const note =
    noteText || voiceNote
      ? { text: noteText || undefined, heard: typeof heard === "string" ? heard.slice(0, 2000) : undefined, audio: voiceNote }
      : undefined;

  const input = {
    audio: audio.data,
    mimeType: audio.mimeType,
    teacher,
    level: levelOr(form.get("level")),
    history: parseHistory(form.get("history")),
  };
  const lang = await explainLang(u.userId); // explanations follow the app language
  const replyWanted = form.get("only") !== "evaluation"; // re-checks ("Adicionar contexto") only need corrections

  // Two Gemini calls in parallel, streamed as NDJSON as each one finishes:
  // the fast reply (transcript + teacher's answer) usually lands seconds before the full corrections.
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (e: TurnEvent) => controller.enqueue(encoder.encode(JSON.stringify(e) + "\n"));
      const t0 = Date.now();
      const lap = (stage: string) => console.info(`[timing] chat-turn ${stage} ${Date.now() - t0}ms`);
      const reply = !replyWanted
        ? Promise.resolve()
        : quickReply(input)
            .then((r) => (lap("reply"), send({ type: "reply", ...r })))
            .catch((e) => {
              console.error("[chat-turn] reply", e);
              send({ type: "error", part: "reply", error: aiDown(e) ? "ai.unavailable" : "O professor não conseguiu responder. Tente novamente." });
            });
      const evaluation = evaluateAudio({ ...input, note, lang })
        .then((evaluation) => (lap("evaluation"), send({ type: "evaluation", evaluation })))
        .catch((e) => {
          console.error("[chat-turn] evaluation", e);
          send({ type: "error", part: "evaluation", error: aiDown(e) ? "ai.unavailable" : "Não foi possível analisar seu áudio. Tente novamente." });
        });
      // Precise word timings for "Minha voz", measured locally (not needed for re-checks: same recording).
      const timings = !replyWanted
        ? Promise.resolve()
        : whisperWordTimings(input.audio)
            .then((words) => (lap("whisper"), words.length && send({ type: "timings", words })))
            .catch((e) => console.error("[chat-turn] timings", e)); // the evaluation's timings remain as a fallback
      await Promise.all([reply, evaluation, timings]);
      controller.close();
    },
  });
  return new Response(stream, { headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" } });
});
