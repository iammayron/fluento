// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, renderHook } from "@testing-library/react";

const stopPlayer = vi.fn();
vi.mock("@/store/player", () => ({ usePlayer: { getState: () => ({ stop: stopPlayer }) } }));

const rec = vi.hoisted(() => ({
  supported: true,
  startError: null as unknown,
  instances: [] as { start: ReturnType<typeof vi.fn>; stop: ReturnType<typeof vi.fn>; cancel: ReturnType<typeof vi.fn>; analyser: object }[],
}));
vi.mock("@/lib/recorder", () => ({
  VoiceRecorder: class {
    static supported = () => rec.supported;
    analyser = {};
    start = vi.fn(async () => {
      if (rec.startError) throw rec.startError;
    });
    stop = vi.fn(async () => ({ blob: new Blob(["x"]), durationMs: 1200, mimeType: "audio/webm" }));
    cancel = vi.fn();
    constructor() {
      rec.instances.push(this);
    }
  },
}));

import { useVoiceRecorder } from "./useVoiceRecorder";

beforeEach(() => {
  rec.supported = true;
  rec.startError = null;
  rec.instances.length = 0;
  stopPlayer.mockClear();
});
afterEach(cleanup);

describe("useVoiceRecorder", () => {
  it("starts recording, stopping playback and exposing the analyser", async () => {
    const { result } = renderHook(() => useVoiceRecorder());
    let err: unknown;
    await act(async () => {
      err = await result.current.start();
    });
    expect(err).toBeNull();
    expect(stopPlayer).toHaveBeenCalled();
    expect(result.current.recording).toBe(true);
    expect(result.current.opening).toBe(false);
    expect(result.current.analyser).toBe(rec.instances[0].analyser);
  });

  it("opens one mic for a double start", async () => {
    const { result } = renderHook(() => useVoiceRecorder());
    await act(async () => {
      await Promise.all([result.current.start(), result.current.start()]);
    });
    expect(rec.instances).toHaveLength(1);
  });

  it("maps failures to error keys", async () => {
    const { result } = renderHook(() => useVoiceRecorder());
    rec.supported = false;
    expect(await result.current.start()).toBe("rec.unsupported");
    rec.supported = true;
    rec.startError = new DOMException("no", "NotAllowedError");
    await act(async () => expect(await result.current.start()).toBe("rec.micDenied"));
    rec.startError = new Error("boom");
    await act(async () => expect(await result.current.start()).toBe("rec.micFailed"));
    expect(result.current.recording).toBe(false);
  });

  it("stop returns the recording and resets; a second stop is a no-op", async () => {
    const { result } = renderHook(() => useVoiceRecorder());
    await act(async () => void (await result.current.start()));
    let out: unknown;
    await act(async () => {
      out = await result.current.stop();
    });
    expect(out).toMatchObject({ durationMs: 1200 });
    expect(result.current.recording).toBe(false);
    expect(result.current.analyser).toBeNull();
    expect(await result.current.stop()).toBeNull();
  });

  it("resets even when the recorder fails to stop", async () => {
    const { result } = renderHook(() => useVoiceRecorder());
    await act(async () => void (await result.current.start()));
    rec.instances[0].stop.mockRejectedValueOnce(new Error("broken"));
    await act(async () => {
      await expect(result.current.stop()).rejects.toThrow("broken");
    });
    expect(result.current.recording).toBe(false);
    await act(async () => void (await result.current.start()));
    expect(rec.instances).toHaveLength(2); // not stuck on the broken recorder
  });

  it("cancel drops the recording, and unmount cancels an open one", async () => {
    const { result, unmount } = renderHook(() => useVoiceRecorder());
    await act(async () => void (await result.current.start()));
    act(() => result.current.cancel());
    expect(rec.instances[0].cancel).toHaveBeenCalled();
    expect(result.current.recording).toBe(false);
    await act(async () => void (await result.current.start()));
    unmount();
    expect(rec.instances[1].cancel).toHaveBeenCalled();
  });
});
