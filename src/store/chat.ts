"use client";
import { create } from "zustand";
import { DEFAULT_TEACHER, DEFAULT_TEACHERS, type Level, type Teacher, type TeacherId } from "@/config/teachers";
import type { PlacementResult } from "@/config/placement";
import type { Prefs } from "@/db/schema";
import type { DiffSegment, KokoroStatus, WordTiming } from "@/lib/types";
// Circular (i18n reads this store), but `t` is only called inside hydrate(), after both modules load.
import { t } from "@/i18n";

export interface TeacherMessage {
  id: string;
  role: "teacher";
  text: string;
  translation: string;
  status: "pending" | "ready" | "error";
}

export interface StudentMessage {
  id: string;
  role: "student";
  audioKey: string; // the recording's id in /api/recordings (= the message id)
  durationMs: number;
  status: "pending" | "ready" | "error";
  error?: string;
  /** The first full transcript, kept through re-checks: words a context note corrects are marked against it. */
  heardTranscript?: string;
  /** Quick transcript shown while the full analysis (corrections) is still running. */
  liveTranscript?: string;
  rawTranscript?: string;
  correctedSentence?: string;
  /** pt-BR translation of correctedSentence (shown with the translations toggle). */
  translation?: string;
  segments?: DiffSegment[];
  /** When each word of rawTranscript was said in the recording ("Minha voz" replay). */
  words?: WordTiming[];
  /** `words` came from local Whisper (precise): the evaluation's estimates must not replace them. */
  wordsExact?: boolean;
  /** Last clarifying note the student sent to re-check this turn ("Nota de voz" for audio-only). */
  context?: string;
}

export type Message = TeacherMessage | StudentMessage;

/** One conversation with one teacher. Saved in Postgres via /api/conversations (recordings live in S3). */
export interface Session {
  id: string;
  teacherId: TeacherId;
  createdAt: number;
  updatedAt: number;
  messages: Message[];
}

const uid = () => crypto.randomUUID();

/** GET /api/state: everything the app needs at start. Conversations newest first, at most 100. */
export interface AppState {
  prefs: Prefs;
  placement: PlacementResult | null;
  conversations: Session[];
  /** The shipped (seed) teachers, then the user's own. */
  teachers: Teacher[];
}

interface ChatState {
  /** True once hydrate() loaded the user's data. Nothing that reads saved state should run before. */
  hydrated: boolean;
  /** Loads /api/state into the store. Safe to call from every page: runs once, later calls share it. */
  hydrate: () => Promise<void>;
  /** Seeds + the user's own teachers. Empty until hydrated. */
  teachers: Teacher[];
  setTeachers: (t: Teacher[]) => void;
  activeTeacher: TeacherId;
  level: Level;
  /** Placement test result. null = test not taken yet. */
  placement: PlacementResult | null;
  placementOpen: boolean;
  setPlacement: (r: PlacementResult) => void;
  setPlacementOpen: (v: boolean) => void;
  autoPlay: boolean;
  /** App interface language (also the language of the AI's explanations). Portuguese by default. */
  uiLang: "pt" | "en";
  setUiLang: (l: "pt" | "en") => void;
  /** Language of the teacher-builder assistant chat. null = not chosen yet (the assistant asks). */
  assistantLang: "pt" | "en" | null;
  setAssistantLang: (l: "pt" | "en") => void;
  /** Chosen audio devices ("" = the system default). */
  micId: string;
  speakerId: string;
  setMicId: (id: string) => void;
  setSpeakerId: (id: string) => void;
  /** Teacher voice playback speed (chat only; the placement test always plays at 1x). */
  playbackRate: number;
  setPlaybackRate: (r: number) => void;
  showTranslations: boolean;
  kokoro: KokoroStatus | null; // null until the first server check
  sidebarOpen: boolean;
  /** Every conversation, newest activity last; the active one is shown in the chat. */
  sessions: Session[];
  activeSessionId: string | null;
  /** Creates an empty conversation with a teacher and opens it. Returns its id. */
  newSession: (teacherId: TeacherId) => string;
  openSession: (id: string) => void;
  /** Drops a deleted teacher's conversations locally (the server deletes them with the teacher). */
  removeTeacherSessions: (teacherId: TeacherId) => void;
  setTeacher: (id: TeacherId) => void;
  setLevel: (l: Level) => void;
  setAutoPlay: (v: boolean) => void;
  setShowTranslations: (v: boolean) => void;
  setKokoro: (v: KokoroStatus) => void;
  setSidebarOpen: (v: boolean) => void;
  addMessage: (sessionId: string, m: Message) => void;
  patchMessage: (sessionId: string, msgId: string, patch: Partial<Message>) => void;
}

// --- Write-through to the server. Failures are logged, never thrown: the UI already shows the change. ---

const JSON_HEADERS = { "Content-Type": "application/json" };
const warnIfFailed = (tag: string) => (r: Response | void) => {
  if (r && !r.ok) console.warn(`[${tag}] ${r.status}`);
};

let prefsPatch: Prefs = {};
let prefsTimer: ReturnType<typeof setTimeout> | undefined;
function flushPrefs() {
  clearTimeout(prefsTimer);
  if (!Object.keys(prefsPatch).length) return;
  const body = JSON.stringify(prefsPatch);
  prefsPatch = {};
  void fetch("/api/prefs", { method: "PATCH", headers: JSON_HEADERS, body, keepalive: true })
    .then(warnIfFailed("prefs"))
    .catch((e) => console.warn("[prefs]", e));
}
/** Merged and sent once the student stops fiddling (a slider fires many changes). */
function savePrefs(p: Prefs) {
  Object.assign(prefsPatch, p);
  clearTimeout(prefsTimer);
  prefsTimer = setTimeout(flushPrefs, 500);
}
if (typeof window !== "undefined") window.addEventListener("pagehide", flushPrefs);

const saveTimers = new Map<string, ReturnType<typeof setTimeout>>();
const chains = new Map<string, Promise<void>>();
/** One request at a time per conversation, so an older save can never land after a newer one. */
function enqueue(id: string, run: () => Promise<Response | void>) {
  chains.set(id, (chains.get(id) ?? Promise.resolve()).then(run).then(warnIfFailed("conversations")).catch((e) => console.warn("[conversations]", e)));
}
/** Debounced: a turn adds two messages at once, and the reply and corrections often finish together. */
function saveSession(id: string) {
  clearTimeout(saveTimers.get(id));
  saveTimers.set(
    id,
    setTimeout(() => {
      saveTimers.delete(id);
      enqueue(id, async () => {
        const s = useChat.getState().sessions.find((x) => x.id === id);
        if (s) return fetch(`/api/conversations/${id}`, { method: "PUT", headers: JSON_HEADERS, body: JSON.stringify(s) });
      });
    }, 300),
  );
}
function deleteSession(id: string) {
  clearTimeout(saveTimers.get(id));
  saveTimers.delete(id);
  enqueue(id, () => fetch(`/api/conversations/${id}`, { method: "DELETE" }));
}

/** A reload in the middle of a turn leaves "pending" messages that will never finish. */
function failPending(x: Session): Session {
  if (!x.messages.some((m) => m.status === "pending")) return x;
  return {
    ...x,
    messages: x.messages.map((m) =>
      m.status !== "pending" ? m : m.role === "student" ? { ...m, status: "error" as const, error: t("turn.interrupted") } : { ...m, status: "error" as const },
    ),
  };
}

const unanswered = (x: Session) => !x.messages.some((m) => m.role === "student");

let hydrating: Promise<void> | null = null;

export const useChat = create<ChatState>()((set, get) => {
  /**
   * Leaving a conversation the student never answered (only the greeting) deletes it, so clicking
   * "Nova conversa" a few times doesn't fill the history with empty chats.
   */
  const leaveActive = (nextId: string) => {
    const s = get();
    const cur = s.sessions.find((x) => x.id === s.activeSessionId);
    if (!cur || cur.id === nextId || !unanswered(cur)) return;
    set({ sessions: s.sessions.filter((x) => x.id !== cur.id) });
    deleteSession(cur.id);
  };
  /** set() + save the given prefs. */
  const setPref = (p: Prefs & Partial<ChatState>) => {
    set(p as Partial<ChatState>);
    savePrefs(p as Prefs);
  };

  return {
    hydrated: false,
    hydrate: () =>
      (hydrating ??= (async () => {
        const res = await fetch("/api/state");
        if (!res.ok) throw new Error(`state ${res.status}`);
        const d = (await res.json()) as AppState;
        // Prefs share the store's field names; the server only stores validated ones.
        const { activeConversationId, ...prefs } = d.prefs ?? {};
        const sessions = d.conversations.map(failPending).reverse(); // oldest first, like new ones are appended
        set({
          ...prefs,
          teachers: d.teachers,
          placement: d.placement,
          sessions,
          activeSessionId: sessions.some((x) => x.id === activeConversationId) ? activeConversationId! : null,
          hydrated: true,
        });
      })().catch((e) => {
        hydrating = null; // let the next call retry
        throw e;
      })),
    teachers: [],
    setTeachers: (teachers) => set({ teachers }),
    activeTeacher: DEFAULT_TEACHER,
    level: "intermediate",
    placement: null,
    placementOpen: false,
    setPlacement: (placement) => {
      set({ placement, level: placement.level }); // the server sets prefs.level too
      void fetch("/api/placement", { method: "PUT", headers: JSON_HEADERS, body: JSON.stringify(placement) })
        .then(warnIfFailed("placement"))
        .catch((e) => console.warn("[placement]", e));
    },
    setPlacementOpen: (placementOpen) => set({ placementOpen }),
    autoPlay: true,
    uiLang: "pt",
    setUiLang: (uiLang) => {
      setPref({ uiLang });
      flushPrefs(); // the server reads it for the next AI explanation: don't wait for the debounce
    },
    assistantLang: null,
    setAssistantLang: (assistantLang) => setPref({ assistantLang }),
    micId: "",
    speakerId: "",
    setMicId: (micId) => setPref({ micId }),
    setSpeakerId: (speakerId) => setPref({ speakerId }),
    playbackRate: 1,
    setPlaybackRate: (r) => setPref({ playbackRate: Math.min(2, Math.max(0.25, Math.round(r * 100) / 100)) }),
    showTranslations: false,
    kokoro: null,
    sidebarOpen: false,
    sessions: [],
    activeSessionId: null,
    newSession: (teacherId) => {
      const id = uid();
      const now = Date.now();
      leaveActive(id);
      set((s) => ({
        sessions: [...s.sessions, { id, teacherId, createdAt: now, updatedAt: now, messages: [] }],
        activeSessionId: id,
        activeTeacher: teacherId,
        sidebarOpen: false,
      }));
      saveSession(id);
      savePrefs({ activeConversationId: id, activeTeacher: teacherId });
      return id;
    },
    openSession: (id) => {
      const found = get().sessions.find((x) => x.id === id);
      if (!found) return;
      leaveActive(id);
      set({ activeSessionId: id, activeTeacher: found.teacherId, sidebarOpen: false });
      savePrefs({ activeConversationId: id, activeTeacher: found.teacherId });
    },
    removeTeacherSessions: (teacherId) => {
      const s = get();
      const sessions = s.sessions.filter((x) => x.teacherId !== teacherId);
      const activeSessionId = sessions.some((x) => x.id === s.activeSessionId) ? s.activeSessionId : null;
      set({ sessions, activeSessionId });
      if (activeSessionId !== s.activeSessionId) savePrefs({ activeConversationId: null });
    },
    setTeacher: (id) => {
      set({ sidebarOpen: false });
      setPref({ activeTeacher: id });
    },
    setLevel: (level) => setPref({ level }),
    setAutoPlay: (autoPlay) => setPref({ autoPlay }),
    setShowTranslations: (showTranslations) => setPref({ showTranslations }),
    setKokoro: (kokoro) => set({ kokoro }),
    setSidebarOpen: (sidebarOpen) => set({ sidebarOpen }),
    addMessage: (sessionId, m) => {
      set((s) => ({
        sessions: s.sessions.map((x) => (x.id === sessionId ? { ...x, updatedAt: Date.now(), messages: [...x.messages, m] } : x)),
      }));
      saveSession(sessionId);
    },
    // Saved only when the message is done (ready/error), not on every streamed patch of a pending one.
    patchMessage: (sessionId, msgId, patch) => {
      set((s) => ({
        sessions: s.sessions.map((x) =>
          x.id === sessionId ? { ...x, messages: x.messages.map((m) => (m.id === msgId ? ({ ...m, ...patch } as Message) : m)) } : x,
        ),
      }));
      const m = get().sessions.find((x) => x.id === sessionId)?.messages.find((x) => x.id === msgId);
      if (m && m.status !== "pending") saveSession(sessionId);
    },
  };
});

/** The conversation shown in the chat (undefined before the first one starts). */
export const useActiveSession = () => useChat((s) => s.sessions.find((x) => x.id === s.activeSessionId));
export const activeSession = () => {
  const s = useChat.getState();
  return s.sessions.find((x) => x.id === s.activeSessionId);
};

const pick = (list: Teacher[], id: TeacherId) => list.find((t) => t.id === id) ?? list[0] ?? DEFAULT_TEACHERS[0];
/** Never undefined: an unknown/deleted id falls back to the first teacher. */
export const teacherById = (id: TeacherId) => pick(useChat.getState().teachers, id);
export const useTeacher = (id: TeacherId) => useChat((s) => pick(s.teachers, id));
