---
paths:
  - "src/components/**"
  - "src/hooks/**"
  - "src/app/**/page.tsx"
  - "src/app/layout.tsx"
  - "src/store/**"
---

# UI conventions

## Tokens (`tailwind.config.ts`)

Dark-only, no CSS variables. Tints are opacity modifiers on a token (`bg-accent/10`, `border-accent/50`, `bg-error/15`), never a new token. Neutral hover/fill is `bg-white/5` / `bg-white/10`.

| Class | Hex | Use for |
|---|---|---|
| `bg-surface` | #09090B | page background, inputs |
| `bg-panel` | #121215 | sidebar, side panels |
| `bg-elevated` | #18181B | cards, dialogs, popovers |
| `border-line` | #27272A | every border and divider |
| `text-fg` | #F4F4F5 | primary text, headings |
| `text-fg-muted` | #D4D4D8 | body text on cards, labels, secondary buttons |
| `text-fg-subtle` | #A1A1AA | icons, inactive controls, descriptions |
| `text-fg-faint` | #71717A | hints, eyebrows, timestamps, placeholders |
| `bg-accent` / `hover:bg-accent-hover` | #6366F1 / #818CF8 | primary action, selected state, focus border (`focus:border-accent`) |
| `text-accent-fg` | #C7D2FE | text on an accent tint (AI button, active chip) |
| `bg-danger` / `hover:bg-danger-hover` | #E11D48 / #F43F5E | destructive buttons |
| `text-error` | #FB7185 | error text, wrong words |
| `text-correct` | #34D399 | correct words, success |
| `text-warning` | #FCD34D | warnings |
| `text-2xs` / `text-3xs` | 11px / 10px | eyebrows, hints, chips / badges, kbd |

**No raw palette colors** (`zinc-`, `indigo-`, `rose-`, `emerald-`, …) outside two exceptions: `CAT_STYLE` (ErrorCategory contract) and `TEACHER_COLORS` (saved gradients). If no token fits, add one here and in the config instead.

## Atomic layout (`src/components/`)

- `atoms/`: one element, no app state. Button, IconButton, Input, Select, Textarea, Label, Hint, Eyebrow, Badge, Kbd, Spinner, ProgressBar, Card, Scrim, Toggle, Avatar, Karaoke, PlayButton.
- `molecules/`: a few atoms with a little behaviour. Dialog, ConfirmDialog, Popover, SegmentedControl, TranslationToggle, Field, TeacherRow.
- `organisms/`: feature components; may use stores, i18n, lib clients.
- `templates/`: page layouts. `providers/`: non-visual components (listeners, effects).
- `src/hooks/`: shared React hooks (`useDismiss`: Esc + click-outside).

Rules:
- A layer imports only from layers below it (atoms ← molecules ← organisms ← templates). Never upward.
- Atoms and molecules don't touch stores. Exception: PlayButton and Karaoke read `usePlayer`; ConfirmDialog uses `useT`.
- Import each component by path (`@/components/atoms/Button`). No barrel `index.ts`.
- **Use an atom before writing a class string.** Need a button, input, label, card, dialog? Use the atom or molecule. Copying its class string into an organism is the bug this layout exists to stop.
- Atoms merge `className` with `cn()` (`src/lib/cn.ts`). It appends; it can't override a conflicting class (no tailwind-merge), so add a prop for a real variant instead of fighting it.
- Disabled = `disabled:opacity-50` everywhere.
- New atoms and molecules ship with a `*.test.tsx` (`// @vitest-environment jsdom`, `@testing-library/react` + `fireEvent`).

## Dialogs and popovers

- Modals use `molecules/Dialog` (Esc, backdrop click, initial focus). It keeps `role="dialog" aria-modal="true"`: AudioRecorder looks for `[aria-modal="true"]` to pause its keyboard shortcuts. Don't drop it.
- Destructive confirms use `ConfirmDialog`.
- Floating panels use `molecules/Popover` (viewport clamp + flip). It keeps `role="dialog"`: DiffTranscript's outside-tap check skips `[role=dialog]`.
- Menus inside a Dialog use `useDismiss(ref, close, { capture: true })` so Esc closes the menu, not the dialog.

## Other

- Every user-facing string goes through `useT()` / `t()` from `@/i18n`. Add the key to `pt.ts` first, then `en.ts`. Dynamic keys (`category.*`, `voiceGroup.*`) are cast `as Key`, so check both files by hand.
- Icons: `lucide-react`. Motion: `framer-motion`, short and interruptible.
- Clickable words use the `data-speak` / `data-word` / `data-w` attributes picked up by the global `WordSpeaker` listener; don't add a second click handler.
- Audio plays through `usePlayer` (`src/store/player.ts`, one shared element). Don't create `new Audio()` in components. Use `PlayButton` (`variant pill|icon`) for audio and `Toggle` for switches.
- Saved store fields (`Prefs` in `src/db/schema.ts`, loaded by `hydrate()`) have no migration: new fields need store defaults that work when old rows lack them, and a rule in `cleanPrefs` (`lib/userData.ts`).
