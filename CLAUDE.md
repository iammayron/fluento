# Fluento — project rules for Claude Code

Voice-first English practice for Brazilian Portuguese speakers. Next.js 15 (App Router) + React 19 + Zustand + Tailwind 3. Gemini (`@google/genai`) hears the student's audio; Kokoro (TTS) and Whisper (word timings) run locally on the Next server. Personal repo, single dev.

## Commands

- `npm run db:up` — Postgres (:5433) + S3 (:9010) in Docker for `npm run dev`; migrations apply on server start (`src/instrumentation.ts`), `npm run db:generate` after a schema change
- `npm run dev` — dev server on :3000 (first run downloads Kokoro ~325 MB + Whisper ~136 MB into `models/`)
- `npm run docker:up` — the whole stack (app image + Postgres + S3) from `.env.local` on :3000. Production: Openship on `friday` (project `proj_5dCGQga1bsbvtfIn`) deploys `docker-compose.yml` from `main`. Host ports come from its env (`APP_PORT=20106`, `POSTGRES_HOST_PORT=25433`, `S3_*_HOST_PORT=29010/29011`; 3000 and 5433 are taken there). Public traffic: Cloudflare Tunnel on friday (`~/docker/cloudflared/.cloudflared/config.yml`, `fluento.mayronalves.com → 127.0.0.1:20106`), not Openship's edge. A compose change needs "Review Compose changes → Apply & deploy" in the Openship dashboard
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
- `src/store/chat.ts` (app state; `hydrate()` loads `/api/state`, setters write through to `/api/prefs`, `/api/conversations/[id]`, `/api/placement`), `src/store/player.ts` (single shared `Audio` element)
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

- **Data**: per-user data lives in Postgres via Drizzle (`src/db/schema.ts`: `users.prefs`/`placement`, `conversations`, `teachers`) and blobs in S3 via `lib/s3.ts` (`rec/<userId>/<msgId>`, `avatars/<userId>/`, `tts/` cache). Nothing goes in localStorage, IndexedDB or app cookies. `npm run db:up` starts dev Postgres (port 5433) + S3; `npm run db:migrate` applies `drizzle/`. Every API route except `api/auth` starts with `requireUser()`.
- Seed teachers (`src/config/seed-teachers.json` + `public/avatars/`) are shared and read-only: never stored in the DB, can't be edited or deleted (`isSeedTeacher`).
- `models/` (and the retired `data/`) are written at runtime and git-ignored. A hook blocks edits under both.
- `prefs` and `conversations.messages` are jsonb with no migration: a shape change must tolerate old rows (`cleanPrefs` in `lib/userData.ts` validates prefs).
- `import "server-only"` guards db, s3, auth, gemini, teacherStore, teacherAssistant, serverLang, kokoroServer, whisperServer, avatarGen, http. Client code may only `import type` from them. `geminiSchema`, `prompts`, `sanitize` are server-used but unguarded: don't import them client-side.
- `seed-teachers.json` is bundled into the client (`DEFAULT_TEACHERS` in store/chat.ts): no secrets there.
- `.npmrc` skips onnxruntime-node's CUDA download; keep it. `next.config.mjs` `serverExternalPackages` must keep kokoro-js, @huggingface/transformers, onnxruntime-node.
- Whisper wants 16 kHz/16-bit mono WAV (client converts in `lib/wav.ts`); anything else silently yields no timings.
- Env (see `.env.example`): `GEMINI_API_KEY`, `DATABASE_URL`, `AUTH_SECRET`, `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`, `S3_*` (required); `GEMINI_MODEL` (default gemini-3.8-flash), `GEMINI_FALLBACK_MODELS` (comma list tried in order on 503/429/404, default gemini-3.7-flash,gemini-3.5-flash,gemini-3.5-flash-lite), `GEMINI_THINKING_BUDGET`, `GEMINI_IMAGE_MODEL` (optional). Never read `.env.local`.

## Workflow

- Commit straight to `main`, short imperative subject (see `git log`). Don't commit or push unless asked.
- After a change: type check (automatic), then `app-verifier` for anything a user can see or hear (dev server + curl + Chrome; it returns `BLOCKED:` when it needs the mic).
- Feature backlog: `Ideas.todo`.
