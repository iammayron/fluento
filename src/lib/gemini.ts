import "server-only";
import { GoogleGenAI, ThinkingLevel, type GenerateContentParameters } from "@google/genai";
import type { Level, Teacher } from "@/config/teachers";
import { CEFRS, PLACEMENT_QUESTIONS, cefrToLevel, type Cefr, type PlacementAnswerNote, type PlacementResult } from "@/config/placement";
import { evaluationSchema, greetingSchema, placementAnswerSchema, placementSchema, quickReplySchema, wordInfoSchema } from "./geminiSchema";
import { noteIntro, buildPersona, buildReplyInstruction, buildSystemInstruction, buildUserParts } from "./prompts";
import { sanitizeEvaluation } from "./sanitize";
import { ENGLISH_EXPLANATIONS, type ExplainLang } from "./serverLang";
import type { Evaluation, HistoryTurn, WordInfo } from "./types";

let client: GoogleGenAI | null = null;
export function getGemini() {
  return getClient();
}
function getClient() {
  if (!client) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) throw new Error("GEMINI_API_KEY is not set");
    // @google/genai 3.x defaults to v1, which rejects systemInstruction ("Developer instruction is not enabled").
    client = new GoogleGenAI({ apiKey, apiVersion: "v1beta" });
  }
  return client;
}

/** Text models in order: GEMINI_MODEL, then GEMINI_FALLBACK_MODELS (comma-separated). */
export function geminiModels(env: Record<string, string | undefined> = process.env): string[] {
  const list = [env.GEMINI_MODEL || "gemini-3.8-flash", ...(env.GEMINI_FALLBACK_MODELS || "gemini-3.7-flash,gemini-3.5-flash,gemini-3.5-flash-lite").split(",")];
  return [...new Set(list.map((m) => m.trim()).filter(Boolean))];
}

/**
 * Fast setting for the quick calls, accepted by every model in the chain. A 400 falls back to the next model (slower), so check each model
 * before changing this: lite rejects `thinkingBudget: 0`, 3.7/3.8 Flash reject `MINIMAL` (both checked 2026-12-01).
 */
const QUICK_THINKING = { thinkingLevel: ThinkingLevel.LOW };

const statusOf = (e: unknown) => (e as { status?: number }).status ?? 0;
/** Overloaded (503), rate-limited (429) or retired (404): the model is down for every call, so it also cools down. */
const isModelDown = (e: unknown) => [503, 429, 404].includes(statusOf(e));

/** Every model in the chain is overloaded, rate-limited or retired: the AI is down, not the request. Routes answer 503 "ai.unavailable". */
export class AiUnavailableError extends Error {
  name = "AiUnavailableError";
}

/**
 * Models that just failed with 503/429/404, skipped until the stored time. During an overload a 503 can take ~20 s to
 * come back; paying it on every request pushed long answers past Cloudflare's 100 s limit (524).
 * ponytail: per-process map, fine for one app container; share it (Postgres/Redis) if the app ever scales out.
 */
const coolingUntil = new Map<string, number>();
const COOLDOWN_MS = 60_000;

/**
 * generateContent over the model chain. Moves to the next model when one is down (503/429/404) or rejects this call (400,
 * e.g. a thinking setting it doesn't support). Every model rejecting it is our bug: that 400 is rethrown, not "AI down".
 */
export async function generate(params: Omit<GenerateContentParameters, "model">) {
  const all = geminiModels();
  const ready = all.filter((m) => (coolingUntil.get(m) ?? 0) <= Date.now());
  const models = ready.length ? ready : all; // everything cooling: try them all rather than fail without asking
  let rejected: unknown;
  let down: unknown;
  for (let i = 0; ; i++) {
    const started = Date.now();
    try {
      const res = await getClient().models.generateContent({ ...params, model: models[i] });
      coolingUntil.delete(models[i]);
      console.info(`[timing] gemini ${models[i]} ${Date.now() - started}ms`);
      return res;
    } catch (e) {
      if (isModelDown(e)) {
        down = e;
        coolingUntil.set(models[i], Date.now() + COOLDOWN_MS);
      } else if (statusOf(e) === 400) {
        rejected ??= e; // specific to this call, so no cooldown
      } else throw e;
      if (i === models.length - 1) {
        if (down === undefined) throw rejected;
        throw new AiUnavailableError(`No Gemini model available (${models.join(", ")})`, { cause: down });
      }
      console.warn(`[gemini] ${models[i]} failed (${statusOf(e)}), trying ${models[i + 1]}`);
    }
  }
}

/** Gemini rejects codec params in MIME types ("audio/webm;codecs=opus"). */
function normalizeMime(mime: string): string {
  return (mime.split(";")[0] || "audio/wav").trim().toLowerCase();
}

export async function evaluateAudio(opts: {
  audio: Buffer;
  mimeType: string;
  teacher: Teacher;
  level: Level;
  history: HistoryTurn[];
  /** Optional clarification from the student (text and/or a voice note) when re-checking a turn. */
  note?: { text?: string; audio?: { data: Buffer; mimeType: string }; /** First transcription, before the note. */ heard?: string };
  /** Language of the explanations (the app language). */
  lang?: ExplainLang;
}): Promise<Evaluation> {
  const budget = Number(process.env.GEMINI_THINKING_BUDGET ?? 512);

  const call = () =>
    generate({
      contents: [
        {
          role: "user",
          parts: [
            { text: buildUserParts(opts.history) },
            { inlineData: { mimeType: normalizeMime(opts.mimeType), data: opts.audio.toString("base64") } },
            ...(opts.note ? [{ text: noteIntro(opts.note.heard) }] : []),
            ...(opts.note?.text ? [{ text: opts.note.text }] : []),
            ...(opts.note?.audio
              ? [{ inlineData: { mimeType: normalizeMime(opts.note.audio.mimeType), data: opts.note.audio.data.toString("base64") } }]
              : []),
          ],
        },
      ],
      config: {
        systemInstruction: buildSystemInstruction(opts.teacher, opts.level, opts.lang),
        responseMimeType: "application/json",
        responseSchema: evaluationSchema,
        temperature: 0.4,
        thinkingConfig: { thinkingBudget: Number.isFinite(budget) ? budget : 512 },
      },
    });

  let lastErr: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await call();
      const text = res.text;
      if (!text) throw new Error("Empty Gemini response");
      return sanitizeEvaluation(JSON.parse(text), opts.lang);
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error("Gemini evaluation failed");
}

export interface QuickReply {
  raw_transcript: string;
  english_text: string;
  portuguese_translation: string;
}

/**
 * Fast first pass of a turn (no thinking, small output): what the student said and the teacher's reply.
 * Runs in parallel with evaluateAudio, so the conversation moves on while corrections are still being worked out.
 */
export async function quickReply(opts: { audio: Buffer; mimeType: string; teacher: Teacher; level: Level; history: HistoryTurn[] }): Promise<QuickReply> {
  let lastErr: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await generate({
        contents: [
          {
            role: "user",
            parts: [{ text: buildUserParts(opts.history) }, { inlineData: { mimeType: normalizeMime(opts.mimeType), data: opts.audio.toString("base64") } }],
          },
        ],
        config: {
          systemInstruction: buildReplyInstruction(opts.teacher, opts.level),
          responseMimeType: "application/json",
          responseSchema: quickReplySchema,
          temperature: 0.7,
          thinkingConfig: QUICK_THINKING,
        },
      });
      const o = JSON.parse(res.text ?? "{}") as Partial<QuickReply>;
      const english = typeof o.english_text === "string" ? o.english_text.trim() : "";
      if (!english) throw new Error("Empty reply");
      return {
        raw_transcript: typeof o.raw_transcript === "string" ? o.raw_transcript.trim() : "",
        english_text: english,
        portuguese_translation: typeof o.portuguese_translation === "string" ? o.portuguese_translation.trim() : "",
      };
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error("Gemini reply failed");
}

const EXAMINER = `You are an experienced English placement examiner (CEFR) for native Brazilian Portuguese speakers. Be honest, not generous.`;

/**
 * Step 1, per answer, while the student is still taking the test: LISTEN to one answer and write examiner notes.
 * Runs in the background, so the final step only combines short text notes and is fast.
 */
export async function assessPlacementAnswer(index: number, audio: { data: Buffer; mimeType: string }): Promise<PlacementAnswerNote> {
  const q = PLACEMENT_QUESTIONS[index];
  const res = await generate({
    contents: [
      {
        role: "user",
        parts: [
          { text: `Question ${index + 1} of ${PLACEMENT_QUESTIONS.length} (target ${q.target}): "${q.en}". Listen to the student's spoken answer.` },
          { inlineData: { mimeType: normalizeMime(audio.mimeType), data: audio.data.toString("base64") } },
        ],
      },
    ],
    config: {
      systemInstruction: `${EXAMINER}
Return: transcript (what they actually said, errors included; "" if silent); estimate (the CEFR level this single answer shows, or "none" if silent/unintelligible/in Portuguese);
notes (2-4 short English bullet points on range of vocabulary and structures, grammatical accuracy, fluency (pauses, fillers, restarts), pronunciation and intelligibility, and whether they really answered the question).`,
      responseMimeType: "application/json",
      responseSchema: placementAnswerSchema,
      temperature: 0.2,
    },
  });
  const o = JSON.parse(res.text ?? "{}") as Partial<PlacementAnswerNote>;
  return {
    transcript: typeof o.transcript === "string" ? o.transcript.slice(0, 1500) : "",
    estimate: CEFRS.includes(o.estimate as Cefr) ? (o.estimate as Cefr) : "none",
    notes: typeof o.notes === "string" ? o.notes.slice(0, 1500) : "",
  };
}

/** Step 2: combine the per-answer notes (null = skipped) into the final level. Text only, so it's quick. */
export async function summarizePlacement(notes: (PlacementAnswerNote | null)[], lang: ExplainLang = "pt"): Promise<PlacementResult> {
  const lines = PLACEMENT_QUESTIONS.map((q, i) => {
    const n = notes[i];
    return n
      ? `Q${i + 1} (target ${q.target}) "${q.en}"\n  Student said: "${n.transcript}"\n  Answer level: ${n.estimate}\n  Examiner notes: ${n.notes}`
      : `Q${i + 1} (target ${q.target}) "${q.en}"\n  SKIPPED`;
  }).join("\n\n");
  const res = await generate({
    contents: [{ role: "user", parts: [{ text: `Examiner notes for each answer of the spoken placement test (questions get harder, A1 to C1):\n\n${lines}` }] }],
    config: {
      systemInstruction: `${EXAMINER}
From the per-answer notes, pick the single CEFR level that best fits the student's SPOKEN English overall. Skipped questions, answers in Portuguese and very short answers to hard questions are evidence of a lower level. The level sets how strict corrections will be.
Write for the student in Brazilian Portuguese, friendly and encouraging, using "você":
- summary_pt: 2-3 sentences explaining the level in plain words.
- strengths_pt: 2-3 short, specific strengths.
- focus_pt: 2-3 short, concrete things to practise next (e.g. "Passado simples: dizer 'I went' em vez de 'I go' ao contar histórias").${lang === "en" ? `\n${ENGLISH_EXPLANATIONS}` : ""}`,
      responseMimeType: "application/json",
      responseSchema: placementSchema,
      temperature: 0.2,
    },
  });
  const o = JSON.parse(res.text ?? "{}") as Partial<PlacementResult>;
  const cefr = CEFRS.includes(o.cefr as Cefr) ? (o.cefr as Cefr) : "A2";
  const list = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && !!x.trim()).slice(0, 4) : []);
  return {
    cefr,
    level: cefrToLevel(cefr),
    summary_pt: typeof o.summary_pt === "string" ? o.summary_pt.trim() : "",
    strengths_pt: list(o.strengths_pt),
    focus_pt: list(o.focus_pt),
    date: new Date().toISOString(),
  };
}

const GREETING_TOPICS = [
  "their weekend", "food they love", "their work or studies", "travel", "music", "a small win this week",
  "the weather where they are", "plans for today", "a show or movie", "hobbies", "something new they learned", "their city",
];

/**
 * A fresh opening line for a new conversation, in character and at the student's level.
 * `avoid` = this teacher's recent openings, so greetings don't repeat.
 */
export async function generateGreeting(teacher: Teacher, level: Level, avoid: string[]): Promise<{ en: string; pt: string }> {
  const topic = GREETING_TOPICS[Math.floor(Math.random() * GREETING_TOPICS.length)];
  const res = await generate({
    contents: [
      {
        role: "user",
        parts: [
          {
            text: `Write your opening line for a NEW voice conversation with the student.
- 2-3 short sentences, fully in character (your voice, your life, your typical expressions), written to be spoken: no emojis, no stage directions.
- Say who you are only briefly (they may already know you); share one small, concrete detail about your day or life right now.
- End with ONE easy, open question. Topic idea (optional): ${topic}.
- Match the student's level in vocabulary and sentence length.
${avoid.length ? `- Must feel different from your recent openings: another topic, and do NOT start with the same first words (vary the hello itself):\n${avoid.map((a) => `  * "${a}"`).join("\n")}` : ""}
Return "en" (the line) and "pt" (a natural Brazilian Portuguese translation).`,
          },
        ],
      },
    ],
    config: {
      systemInstruction: buildPersona(teacher, level),
      responseMimeType: "application/json",
      responseSchema: greetingSchema,
      temperature: 1.0,
      thinkingConfig: QUICK_THINKING,
    },
  });
  const o = JSON.parse(res.text ?? "{}") as { en?: unknown; pt?: unknown };
  const en = typeof o.en === "string" ? o.en.trim().slice(0, 600) : "";
  if (!en) throw new Error("Empty greeting");
  return { en, pt: typeof o.pt === "string" ? o.pt.trim().slice(0, 600) : "" };
}

/** Meaning, synonyms, antonyms and alternatives for a word or phrase, in the context of its sentence. */
export async function wordInfo(text: string, sentence: string, level: Level, lang: ExplainLang = "pt"): Promise<WordInfo> {
  const res = await generate({
    contents: [
      {
        role: "user",
        parts: [
          {
            text: `A Brazilian student learning English (level: ${level}) tapped "${text}" in this sentence:
"${sentence}"

Explain "${text}" as used IN THIS SENTENCE. Return JSON:
- meaning_pt: what it means here, in Brazilian Portuguese, one short sentence (give the closest Portuguese equivalent).
- part_of_speech_pt: in Portuguese, e.g. "verbo", "substantivo", "adjetivo", "expressão", "phrasal verb".
- synonyms: up to 4 English words or phrases that could replace it in this sentence ([] if none make sense, e.g. for "the").
- antonyms: up to 3 ([] if none make sense).
- alternatives: up to 3 other natural ways to say this part of the sentence (the rewritten phrase, not the whole text), each with note_pt explaining the nuance in Portuguese (mais formal, mais casual, mais comum nos EUA...).
- example_en: one short new English example sentence using it the same way.
Keep everything simple for the student's level.${lang === "en" ? `\n${ENGLISH_EXPLANATIONS}` : ""}`,
          },
        ],
      },
    ],
    config: { responseMimeType: "application/json", responseSchema: wordInfoSchema, temperature: 0.3, thinkingConfig: QUICK_THINKING },
  });
  const o = JSON.parse(res.text ?? "{}") as Partial<WordInfo>;
  const strs = (v: unknown, n: number) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && !!x.trim()).slice(0, n) : []);
  return {
    meaning_pt: typeof o.meaning_pt === "string" ? o.meaning_pt.trim() : "",
    part_of_speech_pt: typeof o.part_of_speech_pt === "string" ? o.part_of_speech_pt.trim() : "",
    synonyms: strs(o.synonyms, 4),
    antonyms: strs(o.antonyms, 3),
    alternatives: (Array.isArray(o.alternatives) ? o.alternatives : [])
      .filter((a): a is { text: string; note_pt: string } => !!a && typeof a.text === "string" && !!a.text.trim())
      .slice(0, 3)
      .map((a) => ({ text: a.text.trim(), note_pt: typeof a.note_pt === "string" ? a.note_pt.trim() : "" })),
    example_en: typeof o.example_en === "string" ? o.example_en.trim() : "",
  };
}
