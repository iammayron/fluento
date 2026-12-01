import seedTeachers from "./seed-teachers.json";

/** Teachers are user-managed (data/teachers.json), so ids are plain strings. */
export type TeacherId = string;
export type Level = "beginner" | "intermediate" | "advanced";

export interface Teacher {
  id: TeacherId;
  name: string;
  city: string;
  country: string;
  /** Short badge, e.g. "US", "UK", "CA" */
  accent: string;
  vibe: string;
  /** Short role line shown in the sidebar */
  tagline: string;
  backstory: string;
  /** Persona instructions injected into Gemini's system prompt */
  personality: string;
  voice: {
    languageCode: string;
    name: string; // Neural2 voice id
    speakingRate: number;
    pitch: number;
  };
  /** Local voice picks: browser speech (preferred OS voice names, best first) and Kokoro voice id */
  localVoice: { preferred: string[]; kokoro: string };
  /** Literal Tailwind classes (must be literal so Tailwind can see them) */
  avatarGradient: string;
  accentText: string;
  /** Generated portrait: /avatars/<id>.webp (shipped) or /api/avatars/<file> (generated in the app). Falls back to the gradient. */
  avatarUrl?: string;
}

/** Seeds data/teachers.json on first run (shipped with the project). After that the file is the source of truth. */
const SEED = seedTeachers as Teacher[];

export const DEFAULT_TEACHERS: Teacher[] = SEED;
export type TtsProvider = "kokoro" | "cloud";

export const DEFAULT_TEACHER: TeacherId = "mayron";

/** English Kokoro voices. a = American, b = British; f/m = female/male. */
export const KOKORO_VOICES = [
  "af_heart", "af_bella", "af_nicole", "af_aoede", "af_kore", "af_sarah", "af_nova", "af_sky", "af_alloy", "af_jessica", "af_river",
  "am_michael", "am_fenrir", "am_puck", "am_echo", "am_eric", "am_liam", "am_onyx", "am_adam", "am_santa",
  "bf_emma", "bf_isabella", "bf_alice", "bf_lily",
  "bm_george", "bm_fable", "bm_lewis", "bm_daniel",
] as const;
const VOICE_GROUP: Record<string, string> = { af: "EUA, feminina", am: "EUA, masculina", bf: "Reino Unido, feminina", bm: "Reino Unido, masculina" };
export function kokoroVoiceLabel(id: string) {
  const name = id.slice(3);
  return `${name.charAt(0).toUpperCase()}${name.slice(1)} (${VOICE_GROUP[id.slice(0, 2)] ?? id})`;
}

/** Accent badges offered in the editor (code = the badge shown next to the name). */
export const ACCENTS = [
  { code: "US", label: "Americano (geral)" },
  { code: "NYC", label: "Americano (Nova York)" },
  { code: "UK", label: "Britânico (Londres / padrão)" },
  { code: "BRUM", label: "Britânico (Birmingham)" },
  { code: "SCO", label: "Escocês" },
  { code: "IE", label: "Irlandês" },
  { code: "CA", label: "Canadense" },
  { code: "AU", label: "Australiano" },
  { code: "NZ", label: "Neozelandês" },
  { code: "ZA", label: "Sul-africano" },
  { code: "IN", label: "Indiano" },
] as const;

/** Countries offered in the editor. `value` (English) goes into the persona prompt; `label` is shown in the UI. */
export const COUNTRIES = [
  { value: "USA", label: "Estados Unidos" },
  { value: "Canada", label: "Canadá" },
  { value: "England", label: "Inglaterra" },
  { value: "Scotland", label: "Escócia" },
  { value: "Wales", label: "País de Gales" },
  { value: "Northern Ireland", label: "Irlanda do Norte" },
  { value: "Ireland", label: "Irlanda" },
  { value: "Australia", label: "Austrália" },
  { value: "New Zealand", label: "Nova Zelândia" },
  { value: "South Africa", label: "África do Sul" },
  { value: "India", label: "Índia" },
  { value: "Singapore", label: "Singapura" },
  { value: "Jamaica", label: "Jamaica" },
  { value: "Nigeria", label: "Nigéria" },
  { value: "Philippines", label: "Filipinas" },
] as const;

/** Google Cloud TTS language codes offered in the editor. */
export const CLOUD_LANGS = ["en-US", "en-GB", "en-AU", "en-IN"] as const;

/** Avatar color presets. Full literal class names so Tailwind generates them. */
export const TEACHER_COLORS = [
  { gradient: "bg-gradient-to-br from-indigo-500 to-fuchsia-500", text: "text-indigo-300", backdrop: "indigo-to-pink" },
  { gradient: "bg-gradient-to-br from-amber-500 to-rose-700", text: "text-amber-300", backdrop: "amber-to-rose" },
  { gradient: "bg-gradient-to-br from-cyan-400 to-emerald-500", text: "text-cyan-300", backdrop: "aqua-to-mint" },
  { gradient: "bg-gradient-to-br from-red-500 to-orange-300", text: "text-red-300", backdrop: "coral-to-peach" },
  { gradient: "bg-gradient-to-br from-sky-400 to-blue-600", text: "text-sky-300", backdrop: "sky-blue" },
  { gradient: "bg-gradient-to-br from-lime-400 to-green-600", text: "text-lime-300", backdrop: "lime-to-green" },
  { gradient: "bg-gradient-to-br from-pink-400 to-purple-600", text: "text-pink-300", backdrop: "pink-to-lavender" },
  { gradient: "bg-gradient-to-br from-zinc-400 to-zinc-700", text: "text-zinc-300", backdrop: "cool blue-grey" },
];

/** Starting point for "Novo professor". */
export function blankTeacher(): Teacher {
  return {
    id: "",
    name: "",
    city: "",
    country: "",
    accent: "",
    vibe: "",
    tagline: "",
    backstory: "",
    personality: "",
    voice: { languageCode: "en-US", name: "en-US-Neural2-F", speakingRate: 1, pitch: 0 },
    localVoice: { preferred: [], kokoro: "af_heart" },
    avatarGradient: TEACHER_COLORS[0].gradient,
    accentText: TEACHER_COLORS[0].text,
  };
}

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/** Validates editor input (from the client or a request body). Returns the clean teacher or an error as an i18n key (see src/i18n/pt.ts; no import here, this also runs on the server). */
export function validateTeacher(input: unknown, id: string): Teacher | string {
  const o = (input && typeof input === "object" ? input : {}) as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
  const s = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  const t: Teacher = {
    id,
    name: s(o.name, 40),
    city: s(o.city, 60),
    country: COUNTRIES.find((c) => c.value === o.country)?.value ?? "",
    accent: ACCENTS.find((a) => a.code === o.accent)?.code ?? "",
    vibe: s(o.vibe, 60),
    tagline: s(o.tagline, 80),
    backstory: s(o.backstory, 800),
    personality: s(o.personality, 2000),
    voice: {
      languageCode: CLOUD_LANGS.find((l) => l === o.voice?.languageCode) ?? "en-US",
      name: s(o.voice?.name, 60) || "en-US-Neural2-F",
      speakingRate: clamp(Number(o.voice?.speakingRate) || 1, 0.7, 1.3),
      pitch: clamp(Number(o.voice?.pitch) || 0, -10, 10),
    },
    localVoice: {
      preferred: Array.isArray(o.localVoice?.preferred) ? o.localVoice.preferred.filter((v: unknown) => typeof v === "string").slice(0, 8) : [],
      kokoro: KOKORO_VOICES.find((v) => v === o.localVoice?.kokoro) ?? "af_heart",
    },
    avatarGradient: "",
    accentText: "",
  };
  const color = TEACHER_COLORS.find((c) => c.gradient === o.avatarGradient) ?? TEACHER_COLORS[0];
  t.avatarGradient = color.gradient;
  t.accentText = color.text;
  const url = s(o.avatarUrl, 120);
  if (/^\/(avatars|api\/avatars)\/[a-z0-9-]+\.webp$/.test(url)) t.avatarUrl = url;

  if (!t.name) return "teacher.err.name";
  if (!t.city) return "teacher.err.city";
  if (!t.country) return "teacher.err.country";
  if (!t.accent) return "teacher.err.accent";
  if (!t.personality) return "teacher.err.personality";
  return t;
}

export const LEVELS: { id: Level; label: string }[] = [
  { id: "beginner", label: "Iniciante" },
  { id: "intermediate", label: "Intermediário" },
  { id: "advanced", label: "Avançado" },
];

export function isLevel(v: unknown): v is Level {
  return v === "beginner" || v === "intermediate" || v === "advanced";
}
