---
paths:
  - "src/app/api/**"
  - "src/lib/gemini.ts"
  - "src/lib/geminiSchema.ts"
  - "src/lib/prompts.ts"
  - "src/lib/sanitize.ts"
  - "src/lib/*Server.ts"
  - "src/lib/teacherStore.ts"
  - "src/lib/teacherAssistant.ts"
  - "src/lib/avatarGen.ts"
---

# Server conventions

- Route handlers export `runtime = "nodejs"` (Kokoro, Whisper and sharp need Node). Long Gemini calls set `maxDuration`.
- New server-only modules start with `import "server-only"`. Client code may `import type` from them only.
- Gemini text calls go through `getGemini()` / `getClient()` in `src/lib/gemini.ts` with a schema from `geminiSchema.ts` and `responseMimeType: "application/json"`; parse, then sanitize. Model from `GEMINI_MODEL` — don't hardcode model ids.
- Bad input → `NextResponse.json({ error }, { status: 400 | 413 })` before any Gemini call. User-facing errors are i18n keys when the client shows them (`tMaybe` translates keys it finds in `pt.ts`); don't return raw `e.message` from Gemini to the client.
- `/api/chat-turn` streams NDJSON: one `TurnEvent` (`src/lib/types.ts`) per line. A new event type must be handled in `src/lib/turn.ts`.
- Files on disk: `data/` via `teacherStore` / `avatarGen`, `models/` via `env.cacheDir` + `.kokoro-ready` / `.whisper-ready` marks. Paths from `process.cwd()`.
- Explanations are in the student's language: take `lang` from `serverLang()` and pass it to prompts/sanitize.
