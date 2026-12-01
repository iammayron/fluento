"use client";
import type { TeacherId } from "@/config/teachers";
import { usePlayer } from "@/store/player";
import { activeSession, teacherById, useChat, type Message, type TeacherMessage } from "@/store/chat";
import { getBlob, saveBlob } from "./audioStore";
import { getTtsSource, prefetchTts } from "./ttsClient";
import type { Evaluation, HistoryTurn, TurnEvent } from "./types";
import { toGeminiAudio } from "./wav";
import { t, tMaybe } from "@/i18n";

const uid = () => crypto.randomUUID();

function toHistory(msgs: Message[]): HistoryTurn[] {
  const out: HistoryTurn[] = [];
  for (const m of msgs) {
    if (m.role === "teacher" && m.status === "ready") out.push({ role: "teacher", text: m.text });
    // The quick transcript counts too: the student may answer again before the corrections are done.
    const said = m.role === "student" ? m.rawTranscript || m.liveTranscript : undefined;
    if (said) out.push({ role: "student", text: said });
  }
  return out;
}

/** Reads /api/chat-turn's NDJSON stream, calling `on` for each event as it arrives. */
export async function readTurn(res: Response, on: (e: TurnEvent) => void) {
  if (!res.ok || !res.body) {
    const j = await res.json().catch(() => ({}));
    throw new Error(j.error ? tMaybe(j.error) : t("turn.audioError"));
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buf = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += decoder.decode(value, { stream: true });
    let nl: number;
    while ((nl = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, nl).trim();
      buf = buf.slice(nl + 1);
      if (line) on(JSON.parse(line) as TurnEvent);
    }
  }
}

export function teacherAudioId(msgId: string) {
  return `t:${msgId}`;
}

/** Opens the teacher's most recent conversation, or starts one if there is none. */
export function openTeacher(teacherId: TeacherId) {
  const st = useChat.getState();
  const latest = st.sessions.filter((x) => x.teacherId === teacherId).sort((a, b) => b.updatedAt - a.updatedAt)[0];
  if (latest) st.openSession(latest.id);
  else void newConversation(teacherId);
}

/**
 * Starts a new conversation with a freshly generated greeting (different every time, in character and at
 * the student's level). Shows the teacher "typing" while it's written; falls back to a simple line on error.
 */
export async function newConversation(teacherId: TeacherId) {
  const st = useChat.getState();
  const sessionId = st.newSession(teacherId);
  const msgId = uid();
  st.addMessage(sessionId, { id: msgId, role: "teacher", text: "", translation: "", status: "pending" });

  // This teacher's recent openings, so the new one doesn't repeat them.
  const avoid = st.sessions
    .filter((x) => x.teacherId === teacherId && x.id !== sessionId)
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .map((x) => x.messages.find((m): m is TeacherMessage => m.role === "teacher" && m.status === "ready")?.text)
    .filter((x): x is string => !!x)
    .slice(0, 5);

  let greeting: { en: string; pt: string };
  try {
    const res = await fetch("/api/greeting", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ teacherId, level: st.level, avoid }),
    });
    if (!res.ok) throw new Error();
    greeting = await res.json();
  } catch {
    const { name } = teacherById(teacherId);
    greeting = { en: `Hi! I'm ${name}. How's your day going so far?`, pt: `Oi! Eu sou ${name}. Como está sendo o seu dia?` };
  }
  useChat.getState().patchMessage(sessionId, msgId, { status: "ready", text: greeting.en, translation: greeting.pt });
  const now = useChat.getState();
  if (now.autoPlay && now.activeSessionId === sessionId) {
    void usePlayer.getState().toggle(teacherAudioId(msgId), () => getTtsSource(teacherId, greeting.en));
  }
}

const sessionWith = (msgId: string) => useChat.getState().sessions.find((x) => x.messages.some((m) => m.id === msgId));

/**
 * Re-checks one student turn with a clarifying note (text and/or voice), e.g. "a three é E3".
 * Only the student's corrections change; the teacher's reply that followed stays as it was.
 */
export async function recheckTurn(studentId: string, note: { text?: string; audio?: Blob }) {
  const { level, patchMessage } = useChat.getState();
  const session = sessionWith(studentId);
  if (!session) return;
  const { id: sessionId, teacherId } = session;
  const msgs = session.messages;
  const idx = msgs.findIndex((m) => m.id === studentId);
  const msg = msgs[idx];
  if (!msg || msg.role !== "student") return;
  const blob = await getBlob(msg.audioKey);
  if (!blob) return patchMessage(sessionId, studentId, { status: "error", error: t("turn.recordingNotFound") });

  const text = note.text?.trim();
  patchMessage(sessionId, studentId, { status: "pending", error: undefined, context: text || t("turn.voiceNote") });
  try {
    const form = new FormData();
    const wav = await toGeminiAudio(blob);
    form.append("audio", wav, "turn.wav");
    if (note.audio) form.append("contextAudio", await toGeminiAudio(note.audio), "note.wav");
    if (text) form.append("context", text);
    form.append("teacherId", teacherId);
    form.append("level", level);
    form.append("only", "evaluation");
    // What was understood before the note: words the note corrects become pronunciation marks.
    const heard = msg.heardTranscript || msg.rawTranscript || msg.liveTranscript;
    if (heard) form.append("heard", heard);
    form.append("history", JSON.stringify(toHistory(msgs.slice(0, idx))));

    let ev: Evaluation | undefined;
    let failure = "";
    await readTurn(await fetch("/api/chat-turn", { method: "POST", body: form }), (e) => {
      if (e.type === "evaluation") ev = e.evaluation;
      else if (e.type === "error") failure = tMaybe(e.error);
    });
    if (!ev) throw new Error(failure || t("turn.audioError"));
    patchMessage(sessionId, studentId, {
      status: "ready",
      rawTranscript: ev.raw_transcript,
      ...(msg.wordsExact ? {} : { words: ev.word_timings }), // same recording: keep Whisper's precise timings
      correctedSentence: ev.corrected_full_sentence,
      translation: ev.portuguese_translation,
      segments: ev.diff_segments,
    });
  } catch (e) {
    patchMessage(sessionId, studentId, { status: "error", error: e instanceof Error ? e.message : t("turn.audioError") });
  }
}

export async function submitTurn(rec: { blob: Blob; durationMs: number }) {
  const { level, patchMessage, addMessage } = useChat.getState();
  const session = activeSession();
  if (!session) return;
  // Captured now: the student may open another conversation while this one is being evaluated.
  const { id: sessionId, teacherId } = session;
  const history = toHistory(session.messages);
  const studentId = uid();
  const replyId = uid();
  const audioKey = studentId; // the recording's id in /api/recordings

  // Optimistic UI: the student's bubble and the teacher's placeholder appear instantly.
  // Uploaded in the background: replay works from memory right away, the upload only matters after a reload.
  void saveBlob(audioKey, rec.blob).catch((e) => console.warn("[recording]", e));
  addMessage(sessionId, { id: studentId, role: "student", audioKey, durationMs: rec.durationMs, status: "pending" });
  addMessage(sessionId, { id: replyId, role: "teacher", text: "", translation: "", status: "pending" });

  let replied = false;
  try {
    const wav = await toGeminiAudio(rec.blob);
    const form = new FormData();
    form.append("audio", wav, wav.type === "audio/wav" ? "turn.wav" : "turn");
    form.append("teacherId", teacherId);
    form.append("level", level);
    form.append("history", JSON.stringify(history));

    let evaluated = false;
    let exact = false;
    await readTurn(await fetch("/api/chat-turn", { method: "POST", body: form }), (e) => {
      if (e.type === "reply") {
        // Fast pass: show what they said and the teacher's answer now; corrections follow.
        replied = true;
        patchMessage(sessionId, studentId, { liveTranscript: e.raw_transcript });
        patchMessage(sessionId, replyId, { status: "ready", text: e.english_text, translation: e.portuguese_translation });
        const now = useChat.getState();
        if (now.autoPlay && now.activeSessionId === sessionId) {
          void usePlayer.getState().toggle(teacherAudioId(replyId), () => getTtsSource(teacherId, e.english_text));
        } else {
          prefetchTts(teacherId, [e.english_text], { first: true });
        }
      } else if (e.type === "timings") {
        exact = true;
        patchMessage(sessionId, studentId, { words: e.words, wordsExact: true });
      } else if (e.type === "evaluation") {
        evaluated = true;
        const ev = e.evaluation;
        patchMessage(sessionId, studentId, {
          status: "ready",
          rawTranscript: ev.raw_transcript,
          heardTranscript: ev.raw_transcript,
          ...(exact ? {} : { words: ev.word_timings }), // Whisper's timings win when they arrived first
          correctedSentence: ev.corrected_full_sentence,
          translation: ev.portuguese_translation,
          segments: ev.diff_segments,
        });
        // "Versão corrigida" is usually the next thing played: have it ready.
        prefetchTts(teacherId, [ev.corrected_full_sentence], { first: true });
      } else if (e.part === "reply") {
        patchMessage(sessionId, replyId, { status: "error" });
      } else {
        patchMessage(sessionId, studentId, { status: "error", error: tMaybe(e.error) });
      }
    });
    if (!replied) patchMessage(sessionId, replyId, { status: "error" });
    if (!evaluated && !useChat.getState().sessions.some((x) => x.messages.some((m) => m.id === studentId && m.status === "error"))) {
      patchMessage(sessionId, studentId, { status: "error", error: t("turn.analyzeFailed") });
    }
  } catch (e) {
    const msg = e instanceof Error ? e.message : t("turn.audioError");
    patchMessage(sessionId, studentId, { status: "error", error: msg });
    if (!replied) patchMessage(sessionId, replyId, { status: "error" }); // keep a reply that already arrived
  }
}
