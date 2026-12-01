// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Message, Session } from "./chat";

const KEY = "fala-ai-settings"; // never rename: it holds every user's settings and history

/** Fresh store module, rehydrated from whatever localStorage holds (the module does it on import). */
async function load() {
  vi.resetModules();
  const mod = await import("./chat");
  await new Promise((r) => setTimeout(r, 0)); // let the post-rehydrate "pending -> error" fix run
  return mod.useChat;
}

const session = (id: string, updatedAt: number, messages: Message[], teacherId = "mayron"): Session => ({
  id,
  teacherId,
  createdAt: updatedAt,
  updatedAt,
  messages,
});
const student = (id: string, status: "pending" | "ready" | "error" = "ready"): Message => ({
  id,
  role: "student",
  audioKey: `user:${id}`,
  durationMs: 1000,
  status,
});
const teacher = (id: string, status: "pending" | "ready" | "error" = "ready"): Message => ({
  id,
  role: "teacher",
  text: "Hi",
  translation: "Oi",
  status,
});

beforeEach(() => localStorage.clear());

describe("rehydrate", () => {
  it("keeps defaults for fields an old save doesn't have", async () => {
    // An early save: no playbackRate, uiLang, micId, speakerId, showTranslations or placement.
    localStorage.setItem(
      KEY,
      JSON.stringify({ state: { activeTeacher: "ana", level: "advanced", autoPlay: false, sessions: [], activeSessionId: null }, version: 0 }),
    );
    const s = (await load()).getState();
    expect(s).toMatchObject({ activeTeacher: "ana", level: "advanced", autoPlay: false });
    expect(s).toMatchObject({ playbackRate: 1, uiLang: "pt", micId: "", speakerId: "", showTranslations: false, placement: null });
  });

  it("loads a save that still has the removed ttsProvider field", async () => {
    localStorage.setItem(KEY, JSON.stringify({ state: { level: "beginner", ttsProvider: "cloud", sessions: [], activeSessionId: null }, version: 0 }));
    const s = (await load()).getState();
    expect(s).toMatchObject({ level: "beginner", sessions: [] });
    // Not written back: partialize no longer lists it, so the next save drops it.
    s.setLevel("advanced");
    expect(JSON.parse(localStorage.getItem(KEY)!).state).not.toHaveProperty("ttsProvider");
  });

  it("starts from defaults when the save is corrupt", async () => {
    localStorage.setItem(KEY, "{not json");
    const s = (await load()).getState();
    expect(s).toMatchObject({ level: "intermediate", sessions: [], activeSessionId: null });
  });

  it("turns messages left pending by a reload into errors", async () => {
    const saved = session("s1", 1, [teacher("t0"), student("u1", "pending"), teacher("t1", "pending")]);
    const untouched = session("s2", 2, [student("u2"), teacher("t2")]);
    localStorage.setItem(KEY, JSON.stringify({ state: { sessions: [saved, untouched], activeSessionId: "s1" }, version: 0 }));
    const s = (await load()).getState();
    const [a, b] = s.sessions;
    expect(a.messages[0]).toEqual(teacher("t0"));
    expect(a.messages[1]).toMatchObject({ status: "error", error: expect.stringMatching(/^Interrompido/) });
    expect(a.messages[2]).toEqual({ ...teacher("t1"), status: "error" });
    expect(b).toEqual(untouched);
  });
});

describe("partialize", () => {
  it("saves the newest 100 conversations that have a student turn, plus the open one, and no runtime state", async () => {
    const useChat = await load();
    const answered = Array.from({ length: 105 }, (_, i) => session(`s${i}`, i + 10, [teacher(`t${i}`), student(`u${i}`)]));
    const openEmpty = session("open", 1, [teacher("g1")]);
    const closedEmpty = session("closed", 999, [teacher("g2")]);
    useChat.setState({ sessions: [...answered, openEmpty, closedEmpty], activeSessionId: "open", kokoro: { ready: true } as never, sidebarOpen: true });

    const saved = useChat.persist.getOptions().partialize!(useChat.getState()) as { sessions: Session[] };
    const ids = saved.sessions.map((x) => x.id);
    expect(ids).toHaveLength(100);
    expect(ids[0]).toBe("s104"); // newest first
    expect(ids).not.toContain("closed");
    // Pinned: the open chat is cut with the rest when 100 newer ones exist. Not reachable today (only a
    // new chat pushes the count past 100, and a new chat becomes the open one), but worth knowing.
    expect(ids).not.toContain("open");
    expect(saved).not.toHaveProperty("teachers");
    expect(saved).not.toHaveProperty("kokoro");
    expect(saved).not.toHaveProperty("sidebarOpen");
    expect(saved).not.toHaveProperty("placementOpen");
  });

  it("keeps the open conversation even without a student turn", async () => {
    const useChat = await load();
    useChat.setState({ sessions: [session("open", 1, [teacher("g")]), session("other", 2, [teacher("g2")])], activeSessionId: "open" });
    const saved = useChat.persist.getOptions().partialize!(useChat.getState()) as { sessions: Session[] };
    expect(saved.sessions.map((x) => x.id)).toEqual(["open"]);
  });
});

describe("actions", () => {
  it.each([
    [3, 2],
    [0.1, 0.25],
    [1.234, 1.23],
    [1.5, 1.5],
  ])("setPlaybackRate(%j) stores %j", async (r, want) => {
    const useChat = await load();
    useChat.getState().setPlaybackRate(r);
    expect(useChat.getState().playbackRate).toBe(want);
  });

  it("removeTeacherSessions drops that teacher's chats and closes the open one if it was theirs", async () => {
    const useChat = await load();
    useChat.setState({ sessions: [session("a", 1, [], "ana"), session("b", 2, [], "bob")], activeSessionId: "a" });
    useChat.getState().removeTeacherSessions("ana");
    expect(useChat.getState().sessions.map((x) => x.id)).toEqual(["b"]);
    expect(useChat.getState().activeSessionId).toBeNull();
  });

  it("removeTeacherSessions keeps the open chat of another teacher", async () => {
    const useChat = await load();
    useChat.setState({ sessions: [session("a", 1, [], "ana"), session("b", 2, [], "bob")], activeSessionId: "b" });
    useChat.getState().removeTeacherSessions("ana");
    expect(useChat.getState().activeSessionId).toBe("b");
  });
});
