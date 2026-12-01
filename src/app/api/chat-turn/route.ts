import { NextResponse } from "next/server";
import { isLevel } from "@/config/teachers";
import { evaluateAudio, quickReply } from "@/lib/gemini";
import { explainLang } from "@/lib/serverLang";
import { getTeacher } from "@/lib/teacherStore";
import { isCloudConfigured, synthesize } from "@/lib/tts";
import type { HistoryTurn, TurnEvent } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_AUDIO_BYTES = 10 * 1024 * 1024;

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

export async function POST(req: Request) {
  try {
    const form = await req.formData();
    const audio = form.get("audio");
    const teacherId = form.get("teacherId");
    const level = form.get("level");

    if (!(audio instanceof Blob) || audio.size === 0) {
      return NextResponse.json({ error: "Áudio ausente." }, { status: 400 });
    }
    if (audio.size > MAX_AUDIO_BYTES) {
      return NextResponse.json({ error: "Áudio muito longo." }, { status: 413 });
    }
    const teacher = await getTeacher(teacherId);
    if (!teacher) {
      return NextResponse.json({ error: "Professor inválido." }, { status: 400 });
    }
    const lvl = isLevel(level) ? level : "intermediate";

    // Optional clarifying note when the student re-checks a turn.
    const noteText = typeof form.get("context") === "string" ? String(form.get("context")).trim().slice(0, 500) : "";
    const noteAudio = form.get("contextAudio");
    if (noteAudio instanceof Blob && noteAudio.size > MAX_AUDIO_BYTES) {
      return NextResponse.json({ error: "Nota de voz muito longa." }, { status: 413 });
    }
    const hasNoteAudio = noteAudio instanceof Blob && noteAudio.size > 0;
    const note =
      noteText || hasNoteAudio
        ? {
            text: noteText || undefined,
            audio: hasNoteAudio ? { data: Buffer.from(await noteAudio.arrayBuffer()), mimeType: noteAudio.type || "audio/wav" } : undefined,
          }
        : undefined;

    const input = {
      audio: Buffer.from(await audio.arrayBuffer()),
      mimeType: audio.type || "audio/wav",
      teacher,
      level: lvl,
      history: parseHistory(form.get("history")),
    };
    const cloud = form.get("tts") === "cloud" && isCloudConfigured();
    const lang = await explainLang(); // explanations follow the app language
    const replyWanted = form.get("only") !== "evaluation"; // re-checks ("Adicionar contexto") only need corrections

    // Two Gemini calls in parallel, streamed as NDJSON as each one finishes:
    // the fast reply (transcript + teacher's answer) usually lands seconds before the full corrections.
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        const send = (e: TurnEvent) => controller.enqueue(encoder.encode(JSON.stringify(e) + "\n"));
        const reply = !replyWanted
          ? Promise.resolve()
          : quickReply(input)
              .then(async (r) => send({ type: "reply", ...r, audio: cloud ? await synthesize(teacher, r.english_text) : undefined }))
              .catch((e) => {
                console.error("[chat-turn] reply", e);
                send({ type: "error", part: "reply", error: "O professor não conseguiu responder. Tente novamente." });
              });
        const evaluation = evaluateAudio({ ...input, note, lang })
          .then(async (ev) => {
            const text = ev.corrected_full_sentence || ev.raw_transcript;
            send({ type: "evaluation", evaluation: ev, audio: cloud && text ? await synthesize(teacher, text) : undefined });
          })
          .catch((e) => {
            console.error("[chat-turn] evaluation", e);
            send({ type: "error", part: "evaluation", error: "Não foi possível analisar seu áudio. Tente novamente." });
          });
        await Promise.all([reply, evaluation]);
        controller.close();
      },
    });
    return new Response(stream, { headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("[chat-turn]", e);
    return NextResponse.json({ error: "Não foi possível processar seu áudio. Tente novamente." }, { status: 500 });
  }
}
