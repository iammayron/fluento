import type { Level, TeacherId } from "@/config/teachers";

export type DiffType = "unchanged" | "substitution" | "insertion" | "pronunciation";
export type ErrorCategory =
  | "Gramática"
  | "Pronúncia"
  | "Vocabulário"
  | "Sujeito Oculto"
  | "Fluência"
  | "Nenhum";

export interface DiffSegment {
  type: DiffType;
  original: string;
  corrected: string;
  error_category: ErrorCategory;
  explanation_pt: string;
}

export interface TeacherReply {
  english_text: string;
  portuguese_translation: string;
}

/** When each spoken word happens in the student's recording (seconds). Lets the student replay their own words. */
export interface WordTiming {
  word: string;
  start: number;
  end: number;
}

export interface Evaluation {
  raw_transcript: string;
  corrected_full_sentence: string;
  /** pt-BR translation of corrected_full_sentence. */
  portuguese_translation: string;
  diff_segments: DiffSegment[];
  teacher_reply: TeacherReply;
  /** One per word of raw_transcript (split on spaces), in order. May be empty. */
  word_timings: WordTiming[];
}

export interface HistoryTurn {
  role: "student" | "teacher";
  text: string;
}

export interface ChatTurnRequestMeta {
  teacherId: TeacherId;
  level: Level;
  history: HistoryTurn[];
}

export interface TtsPayload {
  audioBase64: string;
  mimeType: string;
}

/** Server-side Kokoro model state. Bytes are summed across all model files. */
/** Download/load status of the local models the app needs: Kokoro (voices) and Whisper (word timing). */
export interface KokoroStatus {
  /** Every model is on disk. */
  downloaded: boolean;
  pct: number;
  loaded: number;
  total: number;
  error: string | null;
  parts?: { id: "kokoro" | "whisper"; downloaded: boolean; loaded: number; total: number }[];
}

/**
 * /api/chat-turn streams one JSON object per line as each part finishes:
 * "reply" (transcript + teacher's answer, fast) and "evaluation" (corrections), or "error".
 */
export type TurnEvent =
  | { type: "reply"; raw_transcript: string; english_text: string; portuguese_translation: string }
  | { type: "evaluation"; evaluation: Evaluation }
  /** Word timings measured locally by Whisper (more precise than the evaluation's): replace them when present. */
  | { type: "timings"; words: WordTiming[] }
  | { type: "error"; part: "reply" | "evaluation"; error: string };

/** What the click-a-word card shows (all explanations in pt-BR, words and examples in English). */
export interface WordInfo {
  meaning_pt: string;
  part_of_speech_pt: string;
  synonyms: string[];
  antonyms: string[];
  /** Other natural ways to say this part of the sentence, with the nuance (more formal, more casual...). */
  alternatives: { text: string; note_pt: string }[];
  example_en: string;
}
