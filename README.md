# Fluento

Voice-first English practice for Brazilian Portuguese speakers. You talk to AI teachers with real personalities and accents; Gemini listens to your audio (so it hears pronunciation, not just words), replies in character and shows word-by-word corrections explained in Portuguese.

## What it does

- **Teachers with personality**: Mayron (US), Giovanna (New York), Chloe (Australia), Millie (Scotland) and Tommy (Birmingham, 1920s). Create, edit or delete your own, by form or by chatting with an AI assistant that fills the form for you.
- **Live turns**: your transcript and the teacher's answer arrive in ~2 s; the full analysis (corrections, fluency, pronunciation) follows a few seconds later.
- **Corrections you can explore**: grammar, vocabulary, pronunciation and fluency (fillers, repeated words), each with an explanation. Click or select any word to hear it, see its meaning, synonyms, antonyms and other ways to say it, or replay it in your own voice.
- **Placement test**: 10 spoken questions (A1 to C1) set your CEFR level, which controls how strict the corrections are.
- **Fresh greetings** every conversation, and a **history** of all conversations with every teacher.
- **Local, free voices**: [Kokoro](https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX) runs on the Next.js server. Cloud voices are coming soon.
- **Settings**: app language (Portuguese or English, which also sets the language of the AI's explanations), microphone, speaker and voice speed.

## Setup

```bash
npm install            # .npmrc skips onnxruntime-node's CUDA download; keep it
cp .env.example .env.local   # only GEMINI_API_KEY is required
npm run dev
```

On first launch the server downloads the Kokoro model (~325 MB) into `models/`; the app shows the progress. Microphone access needs `localhost` or HTTPS.

### Environment

| Variable | Required | Default | Purpose |
|---|---|---|---|
| `GEMINI_API_KEY` | yes | | Gemini API key ([get one](https://aistudio.google.com/apikey)) |
| `GEMINI_MODEL` | no | `gemini-2.5-flash` | Model for turns, corrections, greetings, placement, assistant |
| `GEMINI_THINKING_BUDGET` | no | `512` | Thinking tokens for the full analysis (0 = fastest) |
| `GEMINI_IMAGE_MODEL` | no | `gemini-3.1-flash-image` | Model for AI-generated teacher portraits |

## Where data lives

- `src/config/seed-teachers.json` + `public/avatars/`: the teachers that ship with the project.
- `data/teachers.json` + `data/avatars/`: your teachers and generated portraits (created on first run, git-ignored).
- `models/`: the Kokoro voice model (git-ignored).
- Browser localStorage: settings, placement result and conversation history. IndexedDB: your recordings and cached teacher audio.

## Structure

- `src/app/api/chat-turn`: streams two Gemini calls as NDJSON: a fast reply (transcript + teacher answer) and the full analysis.
- `src/lib/prompts.ts`, `gemini.ts`, `geminiSchema.ts`, `sanitize.ts`: prompts, structured output, and the sanitizer that repairs model output and marks fillers and repeated words.
- `src/lib/kokoroServer.ts`, `src/app/api/tts`, `src/app/api/kokoro`: server-side Kokoro voices and model download status.
- `src/lib/teacherAssistant.ts`, `src/components/TeacherAssistant.tsx`: the "Criar com IA / Editar com IA" chat.
- `src/components/WordSpeaker.tsx`, `src/lib/myVoice.ts`: click-a-word card and "Minha voz" replay (Gemini word timings, snapped to silence).
- `src/i18n/`: interface translations (`pt.ts` is the source of keys, `en.ts` must match it).
- `src/store/chat.ts`: app state (Zustand), persisted to localStorage.

## Notes

- Kokoro only has American and British voices, so regional accents (Australian, Scottish, Brummie) come from each teacher's words and expressions rather than the voice itself.
- No auth or rate limiting yet: add both before exposing the API publicly.
- Internal storage keys still use the old `fala-ai` prefix on purpose: renaming them would wipe existing settings, history and recordings.
