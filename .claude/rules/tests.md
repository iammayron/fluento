---
paths: ["src/**"]
---

# Tests

- Vitest, co-located: `src/**/X.test.ts(x)`. Default env is node; put `// @vitest-environment jsdom` at the top of a file that needs the DOM or `localStorage`.
- New pure logic in `lib/` or `config/` ships with a test next to it. Cover the edge cases the code handles (bad input, limits, fallbacks), not just the happy path.
- Atoms and molecules get component tests: jsdom + `@testing-library/react` with `fireEvent`. No jest-dom matchers (not installed).
- Never call Gemini, onnx (Kokoro/Whisper) or the filesystem in tests: `vi.mock("@/lib/gemini")` / `vi.mock("./gemini")` and friends. `server-only` is stubbed in `vitest.config.mts`.
- Contract tests guard the shared enums (`sanitize.test.ts` checks `TYPES`/`CATS` against `geminiSchema`). Keep them when touching a contract in CLAUDE.md's table.
- Store tests: `vi.resetModules()` then `await import("@/store/chat")` to rehydrate from a seeded `localStorage`. Never rename the storage keys.
- Found a real bug while writing a test? Don't fix production logic in the same change: pin it with a `// BUG:` comment and report it.
- No helper/fixture frameworks: a local helper is fine, a shared one only once 3+ files need it.
- `npm run check` (typecheck + tests) must pass before a commit; the pre-commit hook and the Stop hook (`check-stop.sh`) enforce it.
