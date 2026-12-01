import { CEFRS, type Cefr, type PlacementResult } from "@/config/placement";
import { isLevel } from "@/config/teachers";
import type { Prefs } from "@/db/schema";

/** Conversations kept per user (GET /api/state returns these; older ones are deleted on save). */
export const MAX_CONVERSATIONS = 100;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (v: unknown): v is string => typeof v === "string" && UUID.test(v);

const lang = (v: unknown) => (v === "pt" || v === "en" ? v : undefined);
const bool = (v: unknown) => (typeof v === "boolean" ? v : undefined);
const shortStr = (v: unknown, max: number) => (typeof v === "string" && v.length <= max ? v : undefined);

/** The valid fields of a prefs patch; anything unknown or malformed is dropped (never stored). */
export function cleanPrefs(v: unknown): Prefs {
  if (!v || typeof v !== "object") return {};
  const o = v as Record<string, unknown>;
  const p: Prefs = {
    level: isLevel(o.level) ? o.level : undefined,
    autoPlay: bool(o.autoPlay),
    playbackRate: typeof o.playbackRate === "number" && o.playbackRate >= 0.25 && o.playbackRate <= 2 ? o.playbackRate : undefined,
    uiLang: lang(o.uiLang),
    micId: shortStr(o.micId, 256),
    speakerId: shortStr(o.speakerId, 256),
    showTranslations: bool(o.showTranslations),
    activeTeacher: typeof o.activeTeacher === "string" && /^[a-z0-9-]{1,80}$/.test(o.activeTeacher) ? o.activeTeacher : undefined,
    activeConversationId: o.activeConversationId === null || isUuid(o.activeConversationId) ? (o.activeConversationId as string | null) : undefined,
    assistantLang: lang(o.assistantLang),
  };
  return Object.fromEntries(Object.entries(p).filter(([, x]) => x !== undefined)) as Prefs;
}

const strList = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").slice(0, 10).map((x) => x.slice(0, 500)) : []);

/** A placement result as the client sends it back, or null when it isn't one. */
export function cleanPlacement(v: unknown): PlacementResult | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  if (!CEFRS.includes(o.cefr as Cefr) || !isLevel(o.level) || typeof o.summary_pt !== "string" || typeof o.date !== "string") return null;
  return {
    cefr: o.cefr as Cefr,
    level: o.level,
    summary_pt: o.summary_pt.slice(0, 2000),
    strengths_pt: strList(o.strengths_pt),
    focus_pt: strList(o.focus_pt),
    date: o.date.slice(0, 40),
  };
}
