---
name: teacher-field
description: Add or change a teacher field, accent, country or voice and keep the form, the AI assistant, validation, avatars and the seed in sync. Use when the user says "add a field to teachers", "new accent", "new country", "teachers should have X", "/teacher-field".
---

# Change the teacher model

1. **Type + validation** — `src/config/teachers.ts`: the `Teacher` interface, and `validateTeacher` (max length, default, `teacher.err.*` key if required). It runs on client and server. New accent/country/voice → `ACCENTS` / `COUNTRIES` / `KOKORO_VOICES`.
2. **Seed** — `src/config/seed-teachers.json` for the shipped teachers (bundled into the client). Existing user teachers (Postgres `teachers.data`) won't have the field: `validateTeacher` must give it a default. Don't edit `data/` by hand.
3. **Form** — `src/components/organisms/TeacherForm.tsx`: the input, plus `assistantDraft` and `applyPatch` so the AI assistant can read and fill it.
4. **Assistant** — `src/lib/teacherAssistant.ts`: `AssistantPatch`, `LIMITS` (same max as `validateTeacher`), the response `schema`, and the `systemPrompt` field rules. New accent → `accentFor()` map and `AMERICAN` set if it uses US voices. Field label → `FIELD_LABELS` in `src/components/organisms/TeacherAssistant.tsx`.
5. **Persona** — if the field should shape how the teacher talks, use it in `src/lib/prompts.ts` `buildPersona`.
6. **Avatar** — if it affects the portrait, `src/app/api/avatars/route.ts` draft + limit and `src/lib/avatarGen.ts` prompt.
7. **i18n** — labels/placeholders in `pt.ts` then `en.ts`; `accent.*` / `country.*` keys for new badges.
8. **Check** — `contract-auditor` (teacher-field grid), then `app-verifier`: create a teacher via `/teachers/new` with the assistant, save, reload, edit, delete it.

Don't build on the Cloud TTS `voice{}` fields; they are slated for removal.
