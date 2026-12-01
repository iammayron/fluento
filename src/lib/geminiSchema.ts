import { Type, type Schema } from "@google/genai";

/** Structured-output schema for Gemini. Mirrors `Evaluation` in ./types. */
export const evaluationSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    raw_transcript: { type: Type.STRING },
    corrected_full_sentence: { type: Type.STRING },
    portuguese_translation: { type: Type.STRING },
    diff_segments: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          type: {
            type: Type.STRING,
            format: "enum",
            enum: ["unchanged", "substitution", "insertion", "pronunciation"],
          },
          original: { type: Type.STRING },
          corrected: { type: Type.STRING },
          error_category: {
            type: Type.STRING,
            format: "enum",
            enum: ["Gramática", "Pronúncia", "Vocabulário", "Sujeito Oculto", "Fluência", "Nenhum"],
          },
          explanation_pt: { type: Type.STRING },
        },
        required: ["type", "original", "corrected", "error_category", "explanation_pt"],
        propertyOrdering: ["type", "original", "corrected", "error_category", "explanation_pt"],
      },
    },
    word_timings: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: { word: { type: Type.STRING }, start: { type: Type.NUMBER }, end: { type: Type.NUMBER } },
        required: ["word", "start", "end"],
        propertyOrdering: ["word", "start", "end"],
      },
    },
  },
  required: ["raw_transcript", "corrected_full_sentence", "portuguese_translation", "diff_segments", "word_timings"],
  propertyOrdering: ["raw_transcript", "word_timings", "corrected_full_sentence", "portuguese_translation", "diff_segments"],
};

/** Placement test result. Level is derived from cefr on the server, not asked of the model. */
export const placementSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    cefr: { type: Type.STRING, format: "enum", enum: ["A1", "A2", "B1", "B2", "C1", "C2"] },
    summary_pt: { type: Type.STRING },
    strengths_pt: { type: Type.ARRAY, items: { type: Type.STRING } },
    focus_pt: { type: Type.ARRAY, items: { type: Type.STRING } },
  },
  required: ["cefr", "summary_pt", "strengths_pt", "focus_pt"],
  propertyOrdering: ["cefr", "summary_pt", "strengths_pt", "focus_pt"],
};

/** One placement answer, assessed while the student is still taking the test. */
export const placementAnswerSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    transcript: { type: Type.STRING },
    estimate: { type: Type.STRING, format: "enum", enum: ["none", "A1", "A2", "B1", "B2", "C1", "C2"] },
    notes: { type: Type.STRING },
  },
  required: ["transcript", "estimate", "notes"],
  propertyOrdering: ["transcript", "estimate", "notes"],
};

/** A generated opening line for a new conversation. */
export const greetingSchema: Schema = {
  type: Type.OBJECT,
  properties: { en: { type: Type.STRING }, pt: { type: Type.STRING } },
  required: ["en", "pt"],
  propertyOrdering: ["en", "pt"],
};

/** Fast first pass of a turn: transcript + the teacher's reply. */
export const quickReplySchema: Schema = {
  type: Type.OBJECT,
  properties: {
    raw_transcript: { type: Type.STRING },
    english_text: { type: Type.STRING },
    portuguese_translation: { type: Type.STRING },
  },
  required: ["raw_transcript", "english_text", "portuguese_translation"],
  propertyOrdering: ["raw_transcript", "english_text", "portuguese_translation"],
};

/** Word / phrase details for the click-a-word card. */
export const wordInfoSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    meaning_pt: { type: Type.STRING },
    part_of_speech_pt: { type: Type.STRING },
    synonyms: { type: Type.ARRAY, items: { type: Type.STRING } },
    antonyms: { type: Type.ARRAY, items: { type: Type.STRING } },
    alternatives: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: { text: { type: Type.STRING }, note_pt: { type: Type.STRING } },
        required: ["text", "note_pt"],
        propertyOrdering: ["text", "note_pt"],
      },
    },
    example_en: { type: Type.STRING },
  },
  required: ["meaning_pt", "part_of_speech_pt", "synonyms", "antonyms", "alternatives", "example_en"],
  propertyOrdering: ["meaning_pt", "part_of_speech_pt", "synonyms", "antonyms", "alternatives", "example_en"],
};
