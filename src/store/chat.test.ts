// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_TEACHERS } from "@/config/teachers";
import type { AppState, Message, Session } from "./chat";

const session = (id: string, updatedAt: number, messages: Message[], teacherId = "mayron"): Session => ({ id, teacherId, createdAt: updatedAt, updatedAt, messages });
const student = (id: string, status: "pending" | "ready" | "error" = "ready"): Message => ({ id, role: "student", audioKey: id, durationMs: 1000, status });
const teacher = (id: string, status: "pending" | "ready" | "error" = "ready"): Message => ({ id, role: "teacher", text: "Hi", translation: "Oi", status });

let state: AppState;
const fetchMock = vi.fn(async (url: string, _init?: RequestInit) =>
  url === "/api/state" ? new Response(JSON.stringify(state)) : new Response("{}"),
);
const calls = (method: string, url?: string) =>
  fetchMock.mock.calls.filter(([u, init]) => (init?.method ?? "GET") === method && (!url || u === url)).map(([u, init]) => ({ url: u, body: init?.body ? JSON.parse(String(init.body)) : undefined }));

/** Fresh store module, hydrated from `state`. */
async function load() {
  vi.resetModules();
  const { useChat } = await import("./chat");
  await useChat.getState().hydrate();
  return useChat;
}

beforeEach(() => {
  state = { prefs: {}, placement: null, conversations: [], teachers: DEFAULT_TEACHERS };
  fetchMock.mockClear();
  vi.stubGlobal("fetch", fetchMock);
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("hydrate", () => {
  it("applies saved prefs and keeps defaults for the rest", async () => {
    state.prefs = { level: "advanced", autoPlay: false, assistantLang: "en" };
    const s = (await load()).getState();
    expect(s).toMatchObject({ hydrated: true, level: "advanced", autoPlay: false, assistantLang: "en" });
    expect(s).toMatchObject({ playbackRate: 1, uiLang: "pt", micId: "", speakerId: "", showTranslations: false, placement: null, activeSessionId: null });
    expect(s.teachers).toEqual(DEFAULT_TEACHERS);
  });

  it("runs once: a second call shares the first request", async () => {
    const useChat = await load();
    await useChat.getState().hydrate();
    expect(calls("GET", "/api/state")).toHaveLength(1);
  });

  it("can be retried after a failure, and stays unhydrated meanwhile", async () => {
    vi.resetModules();
    const { useChat } = await import("./chat");
    fetchMock.mockResolvedValueOnce(new Response("{}", { status: 500 }));
    await expect(useChat.getState().hydrate()).rejects.toThrow("state 500");
    expect(useChat.getState().hydrated).toBe(false);
    await useChat.getState().hydrate();
    expect(useChat.getState().hydrated).toBe(true);
  });

  it("orders conversations oldest first and reopens the saved active one", async () => {
    state.conversations = [session("s2", 2, [student("u2")]), session("s1", 1, [student("u1")])]; // server: newest first
    state.prefs = { activeConversationId: "s1" };
    const s = (await load()).getState();
    expect(s.sessions.map((x) => x.id)).toEqual(["s1", "s2"]);
    expect(s.activeSessionId).toBe("s1");
  });

  it("ignores a saved active conversation that no longer exists", async () => {
    state.prefs = { activeConversationId: "gone" };
    expect((await load()).getState().activeSessionId).toBeNull();
  });

  it("turns messages left pending by a reload into errors", async () => {
    const saved = session("s1", 1, [teacher("t0"), student("u1", "pending"), teacher("t1", "pending")]);
    const untouched = session("s2", 2, [student("u2"), teacher("t2")]);
    state.conversations = [untouched, saved];
    const [a, b] = (await load()).getState().sessions;
    expect(a.messages[0]).toEqual(teacher("t0"));
    expect(a.messages[1]).toMatchObject({ status: "error", error: expect.stringMatching(/^Interrompido/) });
    expect(a.messages[2]).toEqual({ ...teacher("t1"), status: "error" });
    expect(b).toEqual(untouched);
  });
});

describe("saving", () => {
  it("debounces prefs into one PATCH with the merged fields", async () => {
    const useChat = await load();
    useChat.getState().setPlaybackRate(1.5);
    useChat.getState().setPlaybackRate(3);
    useChat.getState().setAutoPlay(false);
    expect(calls("PATCH")).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(600);
    expect(calls("PATCH", "/api/prefs").map((c) => c.body)).toEqual([{ playbackRate: 2, autoPlay: false }]);
  });

  it("sends uiLang right away (the server reads it for the next explanation)", async () => {
    const useChat = await load();
    useChat.getState().setUiLang("en");
    expect(calls("PATCH", "/api/prefs").map((c) => c.body)).toEqual([{ uiLang: "en" }]);
  });

  it("saves a conversation when a message is added or finishes, not on streamed patches", async () => {
    const useChat = await load();
    const st = useChat.getState();
    const id = st.newSession("mayron");
    st.addMessage(id, student("u1", "pending"));
    await vi.advanceTimersByTimeAsync(400);
    const puts = () => calls("PUT", `/api/conversations/${id}`);
    expect(puts()).toHaveLength(1); // newSession + addMessage coalesced
    st.patchMessage(id, "u1", { liveTranscript: "hi" });
    await vi.advanceTimersByTimeAsync(400);
    expect(puts()).toHaveLength(1);
    st.patchMessage(id, "u1", { status: "ready" });
    await vi.advanceTimersByTimeAsync(400);
    expect(puts()).toHaveLength(2);
    expect(puts()[1].body.messages[0]).toMatchObject({ id: "u1", status: "ready", liveTranscript: "hi" });
  });

  it("deletes the conversation being left when the student never answered it", async () => {
    state.conversations = [session("answered", 1, [teacher("t"), student("u")])];
    const useChat = await load();
    const first = useChat.getState().newSession("mayron");
    useChat.getState().openSession("answered");
    await vi.advanceTimersByTimeAsync(400);
    expect(useChat.getState().sessions.map((x) => x.id)).toEqual(["answered"]);
    expect(calls("DELETE").map((c) => c.url)).toEqual([`/api/conversations/${first}`]);
    // An answered one is kept when left.
    useChat.getState().newSession("mayron");
    expect(useChat.getState().sessions.map((x) => x.id)).toContain("answered");
  });

  it("setPlacement saves the result and sets the level", async () => {
    const useChat = await load();
    const r = { cefr: "C1" as const, level: "advanced" as const, summary_pt: "", strengths_pt: [], focus_pt: [], date: "2026-01-01" };
    useChat.getState().setPlacement(r);
    expect(useChat.getState().level).toBe("advanced");
    expect(calls("PUT", "/api/placement").map((c) => c.body)).toEqual([r]);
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
