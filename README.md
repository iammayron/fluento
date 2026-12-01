# Fala AI

Voice-first English practice for Brazilian Portuguese speakers. Student audio goes straight to Gemini 2.5 Flash (so it hears pronunciation), which returns a structured diff; teacher voices come from Google Cloud TTS (Neural2).

## Setup

```bash
npm install
cp .env.example .env.local   # fill GEMINI_API_KEY + Google Cloud credentials
npm run dev
```

Only `GEMINI_API_KEY` is required. Teacher voices run locally and free by default (browser voices, or Kokoro, a ~90 MB in-browser model downloaded on first use). Google Cloud TTS is optional.

Optional Google Cloud: enable the **Cloud Text-to-Speech API**, create a service account, then either set `GOOGLE_APPLICATION_CREDENTIALS` to the key path or paste the JSON (one line) into `GOOGLE_CLOUD_CREDENTIALS_JSON`. Microphone access needs `localhost` or HTTPS.

## Structure

- `src/config/teachers.ts` – teacher personas, voices, greetings
- `src/lib/prompts.ts`, `geminiSchema.ts`, `gemini.ts`, `sanitize.ts` – evaluation pipeline
- `src/app/api/chat-turn` – Gemini evaluation; two parallel Cloud TTS calls only if Cloud voice is selected
- `src/app/api/tts` – optional Cloud TTS (on demand)
- `src/lib/ttsClient.ts`, `speech.ts`, `kokoro.ts` – voice providers (browser / Kokoro / Cloud)
- `src/lib/recorder.ts` – MediaRecorder with MIME fallback; `wav.ts` re-encodes to 16 kHz mono WAV before upload
- `src/components/DiffTranscript.tsx`, `CorrectionPopover.tsx` – the smart diff UI

## Notes

- Audio is cached in IndexedDB (TTS keyed by voice + text hash, recordings per session). Conversations are in memory only; settings persist in localStorage.
- Karaoke highlighting uses speech boundary events (browser voices) or estimated timing. Kokoro has no Australian voice, so Chloe uses a British one there.
- No auth or rate limiting in V1; add both before exposing the API publicly.
