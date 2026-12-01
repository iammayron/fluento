import type { DiffSegment, DiffType, ErrorCategory, Evaluation, WordTiming } from "./types";

export const TYPES: DiffType[] = ["unchanged", "substitution", "insertion", "pronunciation"];
export const CATS: ErrorCategory[] = ["Gramática", "Pronúncia", "Vocabulário", "Sujeito Oculto", "Fluência", "Nenhum"];

const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
/** Standalone hesitation sounds. Gemini often leaves them as "unchanged", so we mark them ourselves. */
const FILLER = /^(u+h+|u+h?m+|e+r+m*|h+m+|é+|tipo|né)$/i;
const bare = (w: string) => w.replace(/[^\p{L}\p{N}]/gu, "");
const low = (w: string) => bare(w).toLowerCase();
const isFiller = (w: string) => FILLER.test(bare(w));
const TIPS = {
  pt: {
    filler: "Palavra de preenchimento (filler). Em vez de \"uh\"/\"um\", faça uma pausa curta em silêncio ou use \"well...\" ou \"let me think...\" para ganhar tempo de forma natural.",
    repeat: "Palavra repetida (hesitação). Quando precisar de tempo para pensar, faça uma pausa curta em vez de repetir a palavra.",
    intensifier: "Repetir \"really, really\" ou \"very, very\" soa informal. Use um intensificador mais forte: \"extremely\", \"incredibly\" ou \"super\".",
  },
  en: {
    filler: "Filler sound. Instead of \"uh\"/\"um\", take a short silent pause or say \"well...\" or \"let me think...\" to buy time naturally.",
    repeat: "Repeated word (hesitation). When you need time to think, pause briefly instead of repeating the word.",
    intensifier: "Repeating \"really, really\" or \"very, very\" sounds informal. Use one stronger word: \"extremely\", \"incredibly\" or \"super\".",
  },
};
/** "really, really" / "very, very": emphasis by repetition, swapped for a stronger word. */
const INTENSIFIERS = new Set(["really", "very"]);
/** Doubles that are real grammar, not stutters ("I know that that works", "I had had enough"). */
const REAL_DOUBLES = new Set(["that", "had"]);
const isDouble = (prev: string | undefined, w: string) => !!prev && !!low(w) && low(prev) === low(w) && !REAL_DOUBLES.has(low(w));

/**
 * Marks what Gemini often leaves as "unchanged": hesitation sounds and immediate repeats ("it's it's")
 * become "Fluência"; "really, really" becomes a "Vocabulário" swap for "extremely".
 */
function markFluency(segs: DiffSegment[], tips: (typeof TIPS)[keyof typeof TIPS]): DiffSegment[] {
  const out: DiffSegment[] = [];
  const mark = (original: string, corrected: string, error_category: ErrorCategory, explanation_pt: string) =>
    out.push({ type: "substitution", original, corrected, error_category, explanation_pt });
  for (const s of segs) {
    if (s.type !== "unchanged") {
      out.push(s);
      continue;
    }
    let buf: string[] = [];
    let last: string | undefined;
    const flush = () => {
      if (buf.length) out.push({ ...s, original: buf.join(" ") });
      buf = [];
    };
    for (const w of s.original.split(/\s+/).filter(Boolean)) {
      if (isFiller(w)) {
        flush();
        mark(w, "", "Fluência", tips.filler);
      } else if (isDouble(last, w) && INTENSIFIERS.has(low(w)) && buf.length && low(buf[buf.length - 1]) === low(w)) {
        const prev = buf.pop()!;
        flush();
        mark(`${prev} ${w}`, "extremely", "Vocabulário", tips.intensifier);
      } else if (isDouble(last, w)) {
        flush();
        mark(w, "", "Fluência", tips.repeat);
      } else {
        buf.push(w);
      }
      last = w;
    }
    flush();
  }
  return out;
}

/** Applies the same fixes to the corrected sentence, re-capitalizing when a filler started it ("Um the" -> "The"). */
function cleanCorrected(text: string): string {
  const out: string[] = [];
  let capNext = false;
  let last: string | undefined;
  for (const w of text.split(/\s+/).filter(Boolean)) {
    const prev = last;
    last = w;
    if (isFiller(w)) {
      capNext ||= /^\p{Lu}/u.test(w);
      continue;
    }
    if (isDouble(prev, w)) {
      if (INTENSIFIERS.has(low(w))) {
        const p = out.pop() ?? "";
        out.push((/^\p{Lu}/u.test(p) ? "Extremely" : "extremely") + w.slice(bare(w).length));
      }
      continue;
    }
    out.push(capNext ? w.charAt(0).toUpperCase() + w.slice(1) : w);
    capNext = false;
  }
  return out.join(" ").replace(/\s+([,.!?])/g, "$1").replace(/^[,\s]+/, "");
}

/** What can actually be heard: no case, punctuation or apostrophes ("week." == "week?", "its" == "it's"). */
const spoken = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, "").replace(/\s+/g, " ").trim();

/**
 * Word timings, kept in order with their own word text. The UI matches them to the transcript words by text
 * (see alignWords), so a count that differs slightly from the transcript no longer throws them all away.
 * Out-of-order or impossible times mean the list can't be trusted: dropped.
 */
function cleanTimings(v: unknown): WordTiming[] {
  if (!Array.isArray(v)) return [];
  const out: WordTiming[] = [];
  let last = 0;
  for (const item of v) {
    const t = item as Record<string, unknown> | null;
    const start = Number(t?.start), end = Number(t?.end);
    const word = typeof t?.word === "string" ? t.word.trim() : "";
    if (!word) continue;
    if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || end < start || start < last - 0.5) return [];
    out.push({ word, start, end });
    last = start;
  }
  return out;
}

/** Validates and repairs Gemini's output so the UI can trust it. */
export function sanitizeEvaluation(raw: unknown, lang: keyof typeof TIPS = "pt"): Evaluation {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const rawSegs = Array.isArray(o.diff_segments) ? o.diff_segments : [];

  const segments: DiffSegment[] = [];
  for (const s of rawSegs) {
    if (!s || typeof s !== "object") continue;
    const r = s as Record<string, unknown>;
    let type = TYPES.includes(r.type as DiffType) ? (r.type as DiffType) : "unchanged";
    let original = str(r.original);
    let corrected = str(r.corrected);
    let category = CATS.includes(r.error_category as ErrorCategory)
      ? (r.error_category as ErrorCategory)
      : "Nenhum";
    let explanation = str(r.explanation_pt);

    if (type === "unchanged") {
      if (!original) original = corrected;
      corrected = "";
      category = "Nenhum";
      explanation = "";
    } else {
      if (type === "insertion") original = "";
      // A "change" you can't hear (case/punctuation only) is really unchanged text: the student spoke, they didn't type.
      if (type !== "pronunciation" && original && spoken(original) === spoken(corrected)) {
        type = "unchanged";
        corrected = "";
        category = "Nenhum";
        explanation = "";
      } else if (category === "Nenhum") {
        category = type === "pronunciation" ? "Pronúncia" : "Gramática";
      }
      if (type === "pronunciation") category = "Pronúncia";
    }
    if (!original && !corrected) continue;
    segments.push({ type, original, corrected, error_category: category, explanation_pt: explanation });
  }

  const rawTranscript = str(o.raw_transcript);
  let corrected = str(o.corrected_full_sentence);
  if (!corrected && segments.length) {
    corrected = segments
      .map((s) => (s.type === "unchanged" ? s.original : s.corrected))
      .filter(Boolean)
      .join(" ");
  }

  const tr = (o.teacher_reply && typeof o.teacher_reply === "object" ? o.teacher_reply : {}) as Record<
    string,
    unknown
  >;
  const english = str(tr.english_text) || "Sorry, I didn't catch that. Could you say it again, please?";

  return {
    raw_transcript: rawTranscript,
    word_timings: cleanTimings(o.word_timings),
    corrected_full_sentence: cleanCorrected(corrected || rawTranscript),
    portuguese_translation: str(o.portuguese_translation),
    diff_segments: markFluency(
      segments.length
        ? segments
        : rawTranscript
          ? [{ type: "unchanged", original: rawTranscript, corrected: "", error_category: "Nenhum", explanation_pt: "" }]
          : [],
      TIPS[lang],
    ),
    teacher_reply: {
      english_text: english,
      portuguese_translation:
        str(tr.portuguese_translation) || "Desculpe, não entendi. Pode repetir, por favor?",
    },
  };
}
