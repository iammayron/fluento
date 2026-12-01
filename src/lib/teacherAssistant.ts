import "server-only";
import { Type, type Schema } from "@google/genai";
import { ACCENTS, COUNTRIES, KOKORO_VOICES, kokoroVoiceLabel } from "@/config/teachers";
import { getGemini } from "./gemini";

export type AssistantLang = "pt" | "en";

/** Fields the assistant may fill. All values are English. */
export interface AssistantPatch {
  name?: string;
  city?: string;
  country?: string;
  accent?: string;
  vibe?: string;
  tagline?: string;
  backstory?: string;
  personality?: string;
  kokoro_voice?: string;
  appearance?: string;
}

export interface AssistantTurn {
  reply: string;
  patch: AssistantPatch;
  ready: boolean;
}

const LIMITS: Record<keyof AssistantPatch, number> = {
  name: 40, city: 60, country: 60, accent: 4, vibe: 60, tagline: 80, backstory: 800,
  personality: 2000, kokoro_voice: 20, appearance: 300,
};

const schema: Schema = {
  type: Type.OBJECT,
  properties: {
    reply: { type: Type.STRING },
    patch: {
      type: Type.OBJECT,
      properties: {
        name: { type: Type.STRING },
        city: { type: Type.STRING },
        country: { type: Type.STRING, format: "enum", enum: COUNTRIES.map((c) => c.value) },
        accent: { type: Type.STRING, format: "enum", enum: ACCENTS.map((a) => a.code) },
        vibe: { type: Type.STRING },
        tagline: { type: Type.STRING },
        backstory: { type: Type.STRING },
        personality: { type: Type.STRING },
        kokoro_voice: { type: Type.STRING, format: "enum", enum: [...KOKORO_VOICES] },
        appearance: { type: Type.STRING },
        gender: { type: Type.STRING, format: "enum", enum: ["male", "female"] },
      },
    },
    ready: { type: Type.BOOLEAN },
  },
  required: ["reply", "patch", "ready"],
  propertyOrdering: ["reply", "patch", "ready"],
};

function systemPrompt(lang: AssistantLang) {
  return `You help a Brazilian user create or edit an AI English teacher persona for "Fluento", a voice app where Brazilians practise English by talking with teachers.

# Language
Write "reply" ONLY in ${lang === "pt" ? "Brazilian Portuguese (use 'você')" : "simple, friendly English"}. The user may answer in Portuguese or English; understand both.

# How to talk
- Be a warm, quick chatbot. Ask ONE short, open question at a time and accept free answers.
- Every turn, fill EVERY field you can from everything said so far, not just the last answer. Never ask about something you can reasonably infer:
  where they live gives city, country AND accent together; a job gives tagline and vibe; gender gives kokoro_voice; a description gives appearance.
- Don't block on the name: if the user hasn't given one, propose a fitting name yourself (set it in the patch) and mention they can change it.
- NEVER ask the user to write or describe: the voice, the appearance, the vibe or the tagline. You write those yourself, as soon as you know enough (gender, origin, personality), and the user can ask for changes.
- Ask a follow-up only for a real gap. Do not list the fields or show forms.
- Flow for a new teacher: 1) who they imagine (free description), 2) where the teacher lives or grew up, 3) personality and way of speaking (slang, tone, energy), 4) interests or a detail of their life. Then give a 2-3 line summary, and say they can review the form and save, or ask for changes.
- The app writes a fresh opening line for every conversation, so there is no greeting to write.
- Editing an existing teacher: ask what they want to change and apply it COMPLETELY in the same turn.
  CONSISTENCY SWEEP (every turn, before replying): read every field of the draft (city, country, vibe, tagline, backstory, personality) and rewrite, in this same patch, every field that mentions something the user's change contradicts: places and landmarks, hobbies and interests, slang or expressions tied to the old place. Keep everything else as it was.
  Example: the user says the teacher now lives in Utah and is not into sports -> city "Salt Lake City", backstory and personality without Austin, Texas, Sixth Street, soccer or Texas slang (replace with Utah details).
- Never leave a field contradicting what the user said while you ask a follow-up: if they give only a state or region, set its most likely city now and mention they can change it.
- Fictional characters are fine if the user asks; never copy a real person's identity. The teacher is always kind and patient with learners: no threats or violence.

# Fields ("patch": include only fields you set or changed THIS turn)
Field values are ALWAYS in ENGLISH, even while chatting in Portuguese. Natural and specific:
- name; city; country (from the list); accent (badge code from the list: match where they live or grew up);
- vibe: max 6 words; tagline: max 8 words, role + place (e.g. "Kayak guide in Vancouver");
- backstory: 2-4 sentences;
- personality: how they talk (tone, rhythm, energy), a few typical words or slang used lightly and easy to follow from context, favourite topics. Always end with: "Keeps grammar standard so the student can copy it. Short replies that end with one question."
- gender: "male" or "female", set as soon as the description or the name makes it clear (the app then picks a matching voice);
- kokoro_voice: only when the user asks for a specific kind of voice; otherwise leave it to the app. Match the gender; American voices (af_/am_) for US and Canadian accents, British voices (bf_/bm_) for the others. Options: ${KOKORO_VOICES.map((v) => `${v} = ${kokoroVoiceLabel(v)}`).join(", ")};
- appearance: one line for the portrait (age, hair, clothing, expression); never a real person.

"ready": true only when name, city, country, accent and personality are all filled in the draft after your patch.`;
}

/** One assistant turn: reads the chat so far and the current form draft, replies and returns field changes. */
export async function assistantTurn(opts: {
  lang: AssistantLang;
  messages: { role: "assistant" | "user"; text: string }[];
  draft: AssistantPatch;
}): Promise<AssistantTurn> {
  const transcript = opts.messages.map((m) => `${m.role === "user" ? "User" : "Assistant"}: ${m.text}`).join("\n");
  const res = await getGemini().models.generateContent({
    model: process.env.GEMINI_MODEL || "gemini-2.5-flash",
    contents: [
      {
        role: "user",
        parts: [{ text: `Current draft (empty = not filled yet):\n${JSON.stringify(opts.draft, null, 2)}\n\nConversation so far:\n${transcript}\n\nRespond to the user's last message.` }],
      },
    ],
    config: {
      systemInstruction: systemPrompt(opts.lang),
      responseMimeType: "application/json",
      responseSchema: schema,
      temperature: 0.7,
      thinkingConfig: { thinkingBudget: 256 },
    },
  });
  const o = JSON.parse(res.text ?? "{}") as Partial<AssistantTurn>;
  // Keep only known fields, trimmed to the same limits the form enforces.
  const patch: AssistantPatch = {};
  for (const [k, max] of Object.entries(LIMITS) as [keyof AssistantPatch, number][]) {
    const v = o.patch?.[k];
    if (typeof v === "string" && v.trim()) patch[k] = v.trim().slice(0, max);
  }
  // The model sometimes swaps the voice unasked: only accept it when the user talked about the voice.
  const lastUser = [...opts.messages].reverse().find((m) => m.role === "user")?.text ?? "";
  if (!/\b(vo[zc]|voice|vozes|voices|soa|sound)/i.test(lastUser)) delete patch.kokoro_voice;
  // Moving the teacher to another country without an accent leaves a stale badge: derive it.
  if (patch.country && !patch.accent) {
    const derived = accentFor(patch.country, patch.city || opts.draft.city);
    if (derived && derived !== opts.draft.accent) patch.accent = derived;
  }
  // Edits: the chat reply often changes a fact (city, hobbies) but leaves old details in the long fields.
  // A dedicated pass rewrites only what now contradicts the request.
  if (Object.keys(patch).length && (opts.draft.backstory || opts.draft.personality)) {
    Object.assign(patch, await reconcile({ ...opts.draft, ...patch }, lastUser));
  }
    const gender = (o.patch as { gender?: unknown } | undefined)?.gender;
  const voice = fitVoice(patch.kokoro_voice || opts.draft.kokoro_voice, gender === "male" || gender === "female" ? gender : undefined, patch.accent || opts.draft.accent);
  if (voice) patch.kokoro_voice = voice;
  return { reply: typeof o.reply === "string" ? o.reply.trim() : "", patch, ready: o.ready === true };
}

/** Better-sounding Kokoro voices per family: a = American, b = British; f/m = female/male. */
const VOICE_POOLS: Record<string, string[]> = {
  af: ["af_heart", "af_bella", "af_nicole", "af_aoede", "af_kore", "af_sarah"],
  am: ["am_michael", "am_fenrir", "am_puck"],
  bf: ["bf_emma", "bf_isabella"],
  bm: ["bm_george", "bm_fable", "bm_lewis"],
};
const AMERICAN = new Set(["US", "NYC", "CA"]);

/** Default accent badge for a country (undefined when there's no matching badge, e.g. Jamaica). */
function accentFor(country: string, city?: string): string | undefined {
  if (country === "USA") return /new york|nyc|brooklyn|queens|bronx|manhattan/i.test(city ?? "") ? "NYC" : "US";
  return ({ Canada: "CA", England: "UK", Wales: "UK", Scotland: "SCO", Ireland: "IE", "Northern Ireland": "IE", Australia: "AU", "New Zealand": "NZ", "South Africa": "ZA", India: "IN" } as Record<string, string>)[country];
}

/**
 * Picks a voice as soon as the gender is known (random within the right gender and accent family),
 * or swaps it when the accent moves to the other family. Returns undefined when the current voice already fits.
 * Done here rather than trusted to the model, which often forgets to set the voice.
 */
export function fitVoice(current: string | undefined, gender: "male" | "female" | undefined, accent: string | undefined): string | undefined {
  const g = gender ?? (current ? (current[1] === "m" ? "male" : "female") : undefined);
  if (!g) return undefined;
  const family = accent && !AMERICAN.has(accent) ? "b" : "a";
  const key = family + (g === "male" ? "m" : "f");
  if (current?.startsWith(key)) return undefined;
  const pool = VOICE_POOLS[key];
  return pool[Math.floor(Math.random() * pool.length)];
}

const RECONCILE_FIELDS = ["vibe", "tagline", "backstory", "personality"] as const;
const reconcileSchema: Schema = {
  type: Type.OBJECT,
  properties: Object.fromEntries(RECONCILE_FIELDS.map((k) => [k, { type: Type.STRING }])),
  required: [...RECONCILE_FIELDS],
  propertyOrdering: [...RECONCILE_FIELDS],
};

/**
 * Consistency pass: returns only the long fields that had to change so nothing contradicts the user's
 * latest request or the teacher's current city/country (old places, landmarks, local slang, ruled-out hobbies).
 */
async function reconcile(merged: AssistantPatch, request: string): Promise<AssistantPatch> {
  try {
    const res = await getGemini().models.generateContent({
      model: process.env.GEMINI_MODEL || "gemini-2.5-flash",
      contents: [
        {
          role: "user",
          parts: [
            {
              text: `The user just asked to change an English-teacher persona: "${request}"

Current fields (city, country and accent are already updated):
${JSON.stringify(merged, null, 2)}

Return vibe, tagline, backstory and personality so that NOTHING contradicts the user's request or the current city/country: remove or replace old places and landmarks, slang or expressions tied to an old place (use fitting local touches for the new place instead), and interests the user ruled out (replace them with fitting ones).
Keep everything else exactly as written: same tone, structure and length. Fields stay in English. If a field needs no change, return it unchanged.`,
            },
          ],
        },
      ],
      config: { responseMimeType: "application/json", responseSchema: reconcileSchema, temperature: 0.3, thinkingConfig: { thinkingBudget: 512 } },
    });
    const o = JSON.parse(res.text ?? "{}") as Record<string, unknown>;
    const out: AssistantPatch = {};
    for (const k of RECONCILE_FIELDS) {
      const v = typeof o[k] === "string" ? (o[k] as string).trim().slice(0, LIMITS[k]) : "";
      if (v && v !== merged[k]) out[k] = v;
    }
    return out;
  } catch (e) {
    console.warn("[teachers/assistant] reconcile failed", e);
    return {};
  }
}
