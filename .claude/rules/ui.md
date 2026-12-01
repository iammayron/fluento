---
paths:
  - "src/components/**"
  - "src/app/**/page.tsx"
  - "src/app/layout.tsx"
  - "src/store/**"
---

# UI conventions

- Every user-facing string goes through `useT()` / `t()` from `@/i18n`. Add the key to `pt.ts` first, then `en.ts`. Dynamic keys (`category.*`, `voiceGroup.*`) are cast `as Key`, so check both files by hand.
- Colors: use the tokens in `tailwind.config.ts` — `bg-surface`, `bg-elevated`, `bg-panel`, `border-line`, `bg-accent`, `text-correct`, `text-error`. Don't add new raw palette colors where a token fits.
- Buttons: pill = `rounded-full border border-line h-8 text-xs`; primary `bg-accent`; reuse `PlayButton` (`variant pill|icon`) for audio and `Toggle` for switches, `ConfirmDialog` for destructive confirms.
- Dialogs: `fixed inset-0 … bg-black/70` with `role="dialog" aria-modal="true"` (AudioRecorder looks for `[aria-modal="true"]` to pause its keyboard shortcuts), Esc closes.
- Icons: `lucide-react`. Motion: `framer-motion`, short and interruptible.
- Clickable words use the `data-speak` / `data-word` / `data-w` attributes picked up by the global `WordSpeaker` listener; don't add a second click handler.
- Audio plays through `usePlayer` (`src/store/player.ts`, one shared element). Don't create `new Audio()` in components.
- Persisted store fields (`src/store/chat.ts` `partialize`) have no migration: new fields need defaults that work when old saved state lacks them.
