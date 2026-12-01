# Fluento — project rules for Claude Code

Voice-first English practice for Brazilian Portuguese speakers. Next.js 15 (App Router) + React 19 + Zustand + Tailwind 3. Gemini (`@google/genai`) hears the student's audio; Kokoro (TTS) and Whisper (word timings) run locally on the Next server. Personal repo, single dev.

## Commands

- `npm run dev` — dev server on :3000 (first run downloads Kokoro ~325 MB + Whisper ~136 MB into `models/`)
- `npm run typecheck` — `tsc --noEmit`, ~1.5 s
- `npm test` — Vitest (co-located `*.test.ts(x)`; jsdom per file via `// @vitest-environment jsdom`). `npm run test:watch` while iterating.
- `npm run check` — typecheck + tests. **The gate**: no lint, no formatter, no CI.
- `npm run build` — production build (slow; run before a release-sized change, not every turn)

Gates: the Stop hook (`.claude/hooks/check-stop.sh`) runs typecheck + tests when `src/`, `test/` or config changed; the git pre-commit hook (`simple-git-hooks`, installed by `npm install`) runs `npm run check`. Test rules: `.claude/rules/tests.md`.

## Where code lives

- `src/components/` — Atomic Design: `atoms/` → `molecules/` → `organisms/` → `templates/`, plus `providers/` (non-visual). Lower layers never import higher ones. Tokens and rules: `.claude/rules/ui.md`.
- `src/hooks/` — shared React hooks (`useDismiss`)
- `src/lib/http.ts` — server route helpers (`readJson`, `readAudio`, `str`, `fail`, `withErrors`, `MAX_AUDIO_BYTES`); `src/lib/apiClient.ts` — client `postJson`/`requestJson` (translates `{error}` via `tMaybe`)
- `src/app/api/*` — route handlers (all `runtime = "nodejs"`). `chat-turn` is the core.
- `src/lib/gemini.ts` (calls), `geminiSchema.ts` (structured output), `prompts.ts`, `sanitize.ts` (repairs model output, tags fillers/repeats as `Fluência`)
- `src/lib/turn.ts` — client side of a turn: reads the NDJSON stream, patches messages in the store
- `src/config/teachers.ts` — `Teacher`, `Level`, `ACCENTS`, `COUNTRIES`, `KOKORO_VOICES`, `validateTeacher` (shared client + server)
- `src/config/placement.ts` — CEFR placement questions, `cefrToLevel`
- `src/store/chat.ts` (app state, persisted), `src/store/player.ts` (single shared `Audio` element)
- `src/i18n/pt.ts` is the key source; `en.ts` is `Record<Key, string>`, so the type check enforces matching keys

## Contracts that live in several files (change all copies together)

| Rule | Copies |
|---|---|
| `ErrorCategory` (pt strings are wire values: `Gramática`, `Pronúncia`, `Vocabulário`, `Sujeito Oculto`, `Fluência`, `Nenhum`) | `lib/types.ts`, `lib/geminiSchema.ts` enum, `lib/sanitize.ts` `CATS`, `lib/prompts.ts`, `components/organisms/CorrectionPopover.tsx` `CAT_STYLE`, `i18n/pt.ts` + `en.ts` `category.*` |
| `DiffType` | `lib/types.ts`, `geminiSchema.ts`, `sanitize.ts` `TYPES`, `prompts.ts`, `components/organisms/DiffTranscript.tsx` |
| `Evaluation` / `QuickReply` / `WordInfo` / placement shapes | `lib/types.ts` (or `gemini.ts` `QuickReply`) ↔ `geminiSchema.ts` ↔ `sanitize.ts` / route cleaners ↔ prompt text in `prompts.ts` / `gemini.ts` |
| `TurnEvent` (NDJSON `reply` \| `evaluation` \| `timings` \| `error`) | `lib/types.ts`, emitted by `app/api/chat-turn/route.ts`, consumed by `lib/turn.ts` |
| Teacher field limits (name 40, city 60, vibe 60, tagline 80, backstory 800, personality 2000, appearance 300) | `config/teachers.ts` `validateTeacher`, `lib/teacherAssistant.ts` `LIMITS` + schema, `app/api/avatars/route.ts`, `components/organisms/TeacherForm.tsx` `assistantDraft`/`applyPatch`, `components/organisms/TeacherAssistant.tsx` `FIELD_LABELS` |
| Max audio 10 MB | `lib/http.ts` `MAX_AUDIO_BYTES` (one copy, used by chat-turn and placement/answer) |

Use the `contract-auditor` agent after touching any of these; `/ai-field` and `/teacher-field` are the playbooks.

## Gotchas

- **Never rename the storage keys** `fala-ai-settings` (store/chat.ts), `fala-ai-audio` (IndexedDB, lib/audioStore.ts), `fala-ai-assistant-lang`, or the `fala-lang` cookie (serverLang.ts ↔ AppLanguage.tsx). Renaming wipes saved settings, history and recordings. A hook blocks it.
- `data/` (teachers.json, avatars) and `models/` are written at runtime and git-ignored. Edit `src/config/seed-teachers.json` / `public/avatars/` for shipped teachers. A hook blocks edits under `data/` and `models/`.
- Persisted Zustand state has no `version`/`migrate`: a shape change to a persisted field must tolerate old data on rehydrate.
- `import "server-only"` guards gemini, teacherStore, teacherAssistant, serverLang, kokoroServer, whisperServer, avatarGen, http. Client code may only `import type` from them. `geminiSchema`, `prompts`, `sanitize` are server-used but unguarded: don't import them client-side.
- `seed-teachers.json` is bundled into the client (`DEFAULT_TEACHERS` in store/chat.ts): no secrets there.
- `.npmrc` skips onnxruntime-node's CUDA download; keep it. `next.config.mjs` `serverExternalPackages` must keep kokoro-js, @huggingface/transformers, onnxruntime-node.
- Whisper wants 16 kHz/16-bit mono WAV (client converts in `lib/wav.ts`); anything else silently yields no timings.
- **Cloud TTS is dead code to remove, not extend**: `TtsProvider "cloud"`, `CLOUD_LANGS`, `voice{}` Neural2 fields, Sidebar "Cloud (soon)", `sidebar.cloud*` keys, the `voiceId` cloud branch. Don't build on it.
- Env: only `GEMINI_API_KEY` (required), `GEMINI_MODEL`, `GEMINI_THINKING_BUDGET`, `GEMINI_IMAGE_MODEL`. Never read `.env.local`.

## Workflow

- Commit straight to `main`, short imperative subject (see `git log`). Don't commit or push unless asked.
- After a change: type check (automatic), then `app-verifier` for anything a user can see or hear (dev server + curl + Chrome; it returns `BLOCKED:` when it needs the mic).
- Feature backlog: `Ideas.todo`.
