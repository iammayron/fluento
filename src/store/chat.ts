"use client";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { DEFAULT_TEACHER, DEFAULT_TEACHERS, type Level, type Teacher, type TeacherId, type TtsProvider } from "@/config/teachers";
import type { PlacementResult } from "@/config/placement";
import type { DiffSegment, KokoroStatus, WordTiming } from "@/lib/types";
// Circular (i18n reads this store), but `t` is only called inside the rehydrate callback, after both modules load.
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
  audioKey: string; // IndexedDB key of the user's recording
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
  /** Last clarifying note the student sent to re-check this turn ("Nota de voz" for audio-only). */
  context?: string;
}

export type Message = TeacherMessage | StudentMessage;

/** One conversation with one teacher. Saved in localStorage (recordings live in IndexedDB). */
export interface Session {
  id: string;
  teacherId: TeacherId;
  createdAt: number;
  updatedAt: number;
  messages: Message[];
}

const MAX_SESSIONS = 100;
const uid = () => crypto.randomUUID();

interface ChatState {
  /** From /api/teachers (data/teachers.json). Empty until loaded. */
  teachers: Teacher[];
  setTeachers: (t: Teacher[]) => void;
  activeTeacher: TeacherId;
  level: Level;
  /** Placement test result (localStorage). null = test not taken yet. */
  placement: PlacementResult | null;
  placementOpen: boolean;
  setPlacement: (r: PlacementResult) => void;
  setPlacementOpen: (v: boolean) => void;
  autoPlay: boolean;
  /** App interface language (also the language of the AI's explanations). Portuguese by default. */
  uiLang: "pt" | "en";
  setUiLang: (l: "pt" | "en") => void;
  /** Chosen audio devices ("" = the system default). */
  micId: string;
  speakerId: string;
  setMicId: (id: string) => void;
  setSpeakerId: (id: string) => void;
  /** Teacher voice playback speed (chat only; the placement test always plays at 1x). */
  playbackRate: number;
  setPlaybackRate: (r: number) => void;
  showTranslations: boolean;
  ttsProvider: TtsProvider;
  kokoro: KokoroStatus | null; // null until the first server check
  voiceDialogHidden: boolean;
  sidebarOpen: boolean;
  /** Every conversation, newest activity last; the active one is shown in the chat. */
  sessions: Session[];
  activeSessionId: string | null;
  /** Creates an empty conversation with a teacher and opens it. Returns its id. */
  newSession: (teacherId: TeacherId) => string;
  openSession: (id: string) => void;
  /** Drops a deleted teacher's conversations. */
  removeTeacherSessions: (teacherId: TeacherId) => void;
  setTeacher: (id: TeacherId) => void;
  setLevel: (l: Level) => void;
  setAutoPlay: (v: boolean) => void;
  setShowTranslations: (v: boolean) => void;
  setTtsProvider: (p: TtsProvider) => void;
  setKokoro: (v: KokoroStatus) => void;
  setVoiceDialogHidden: (v: boolean) => void;
  setSidebarOpen: (v: boolean) => void;
  addMessage: (sessionId: string, m: Message) => void;
  patchMessage: (sessionId: string, msgId: string, patch: Partial<Message>) => void;
}

export const useChat = create<ChatState>()(
  persist(
    (set) => ({
      teachers: [],
      setTeachers: (teachers) => set({ teachers }),
      activeTeacher: DEFAULT_TEACHER,
      level: "intermediate",
      placement: null,
      placementOpen: false,
      setPlacement: (placement) => set({ placement, level: placement.level }),
      setPlacementOpen: (placementOpen) => set({ placementOpen }),
      autoPlay: true,
      uiLang: "pt",
      setUiLang: (uiLang) => set({ uiLang }),
      micId: "",
      speakerId: "",
      setMicId: (micId) => set({ micId }),
      setSpeakerId: (speakerId) => set({ speakerId }),
      playbackRate: 1,
      setPlaybackRate: (r) => set({ playbackRate: Math.min(2, Math.max(0.25, Math.round(r * 100) / 100)) }),
      showTranslations: false,
      ttsProvider: "kokoro",
      kokoro: null,
      voiceDialogHidden: false,
      sidebarOpen: false,
      sessions: [],
      activeSessionId: null,
      newSession: (teacherId) => {
        const id = uid();
        const now = Date.now();
        set((s) => ({
          sessions: [...s.sessions, { id, teacherId, createdAt: now, updatedAt: now, messages: [] }],
          activeSessionId: id,
          activeTeacher: teacherId,
          sidebarOpen: false,
        }));
        return id;
      },
      openSession: (id) =>
        set((s) => {
          const found = s.sessions.find((x) => x.id === id);
          return found ? { activeSessionId: id, activeTeacher: found.teacherId, sidebarOpen: false } : {};
        }),
      removeTeacherSessions: (teacherId) =>
        set((s) => {
          const sessions = s.sessions.filter((x) => x.teacherId !== teacherId);
          return { sessions, activeSessionId: sessions.some((x) => x.id === s.activeSessionId) ? s.activeSessionId : null };
        }),
      setTeacher: (id) => set({ activeTeacher: id, sidebarOpen: false }),
      setLevel: (level) => set({ level }),
      setAutoPlay: (autoPlay) => set({ autoPlay }),
      setShowTranslations: (showTranslations) => set({ showTranslations }),
      setTtsProvider: (ttsProvider) => set({ ttsProvider }),
      setKokoro: (kokoro) => set({ kokoro }),
      setVoiceDialogHidden: (voiceDialogHidden) => set({ voiceDialogHidden }),
      setSidebarOpen: (sidebarOpen) => set({ sidebarOpen }),
      addMessage: (sessionId, m) =>
        set((s) => ({
          sessions: s.sessions.map((x) => (x.id === sessionId ? { ...x, updatedAt: Date.now(), messages: [...x.messages, m] } : x)),
        })),
      patchMessage: (sessionId, msgId, patch) =>
        set((s) => ({
          sessions: s.sessions.map((x) =>
            x.id === sessionId ? { ...x, messages: x.messages.map((m) => (m.id === msgId ? ({ ...m, ...patch } as Message) : m)) } : x,
          ),
        })),
    }),
    {
      name: "fala-ai-settings", // old prefix kept on purpose: renaming would wipe saved settings and history
      skipHydration: true, // rehydrated right below, in the browser only (the server has no localStorage)
      partialize: (s) => ({
        activeTeacher: s.activeTeacher,
        level: s.level,
        placement: s.placement,
        autoPlay: s.autoPlay,
        playbackRate: s.playbackRate,
        uiLang: s.uiLang,
        micId: s.micId,
        speakerId: s.speakerId,
        showTranslations: s.showTranslations,
        ttsProvider: s.ttsProvider,
        // Newest 100 conversations. A greeting nobody answered is only kept while it's the open one,
        // so clicking "Nova conversa" a few times doesn't fill the history with empty chats.
        sessions: [...s.sessions]
          .sort((a, b) => b.updatedAt - a.updatedAt)
          .filter((x) => x.id === s.activeSessionId || x.messages.some((m) => m.role === "student"))
          .slice(0, MAX_SESSIONS),
        activeSessionId: s.activeSessionId,
      }),
    },
  ),
);

// Load saved settings the moment the store exists in the browser. Every set() writes the whole persisted
// state, so any write before this (a teacher page loading its list, a hot reload) used to overwrite the
// saved placement test with defaults. localStorage is synchronous, so this finishes before any component runs.
if (typeof window !== "undefined") {
  void Promise.resolve(useChat.persist.rehydrate()).then(() =>
    // A reload in the middle of a turn leaves "pending" messages that will never finish.
    useChat.setState((s) => ({
      sessions: s.sessions.map((x) =>
        x.messages.some((m) => m.status === "pending")
          ? {
              ...x,
              messages: x.messages.map((m) =>
                m.status !== "pending" ? m : m.role === "student" ? { ...m, status: "error" as const, error: t("turn.interrupted") } : { ...m, status: "error" as const },
              ),
            }
          : x,
      ),
    })),
  );
}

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
