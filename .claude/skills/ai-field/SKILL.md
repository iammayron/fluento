---
name: ai-field
description: Add, change or remove a field or category in what Gemini returns (Evaluation, diff segments, ErrorCategory, DiffType, QuickReply, WordInfo, placement) and carry it through schema, types, prompt, sanitizer, stream, store, UI and i18n. Use when the user says "add a correction category", "make the model return X", "new field in the word card", "/ai-field".
---

# Change what the AI returns

Order matters: the schema is what Gemini obeys, the sanitizer is what the client trusts.

1. **Type** — `src/lib/types.ts` (`Evaluation`, `DiffSegment`, `ErrorCategory`, `DiffType`, `WordInfo`, `TurnEvent`), or `QuickReply` in `src/lib/gemini.ts`, or placement types in `src/config/placement.ts`.
2. **Schema** — the matching export in `src/lib/geminiSchema.ts`. Add to `properties`, `required` and `propertyOrdering`; enums use `format: "enum"`.
3. **Prompt** — say what the field means and when to fill it: `src/lib/prompts.ts` (`buildSystemInstruction` for evaluation, `buildReplyInstruction` for the reply) or the inline prompt in `gemini.ts` (`wordInfo`, `generateGreeting`, placement). Explanations are in the student's language (`ExplainLang`).
4. **Sanitize** — `src/lib/sanitize.ts` `sanitizeEvaluation` (default for missing/invalid values; update `TYPES`/`CATS`), or the cleaner in the route (`api/placement/route.ts` `cleanNote`, `api/word-info`). Never trust the model's output shape.
5. **Stream** — if the field rides a turn: `src/app/api/chat-turn/route.ts` emits it, `src/lib/turn.ts` (`submitTurn` and `recheckTurn`) patches it into the message. New persisted message fields go in `src/store/chat.ts` and must tolerate old saved sessions (no `migrate`).
6. **UI** — `DiffTranscript.tsx` / `CorrectionPopover.tsx` (`CAT_STYLE` for a new category) / `StudentBubble.tsx` / `WordSpeaker.tsx`.
7. **i18n** — keys in `src/i18n/pt.ts` first, then `en.ts`. A new category needs `category.<exact pt value>` in both.
8. **Check** — run the `contract-auditor` agent, fix every Must fix, then `app-verifier` with the chat-turn curl (or the word-info call).

A new `ErrorCategory` value is a wire value in Portuguese (like `Gramática`); the user-facing label comes from i18n.
