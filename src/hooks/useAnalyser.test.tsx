// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, renderHook } from "@testing-library/react";
import { useAnalyser } from "./useAnalyser";

let frames: Map<number, FrameRequestCallback>;
const flush = () => {
  const due = [...frames.values()];
  frames.clear();
  due.forEach((f) => f(0));
};

beforeEach(() => {
  frames = new Map();
  let id = 0;
  vi.stubGlobal("requestAnimationFrame", (f: FrameRequestCallback) => (frames.set(++id, f), id));
  vi.stubGlobal("cancelAnimationFrame", (n: number) => frames.delete(n));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("useAnalyser", () => {
  const an = {} as AnalyserNode;

  it("calls onFrame every frame with the analyser, and stops on unmount", () => {
    const onFrame = vi.fn();
    const { unmount } = renderHook(() => useAnalyser(an, onFrame));
    flush();
    flush();
    expect(onFrame).toHaveBeenCalledTimes(3); // the first frame runs right away
    expect(onFrame).toHaveBeenCalledWith(an);
    unmount();
    expect(frames.size).toBe(0);
  });

  it("does nothing without an analyser", () => {
    const onFrame = vi.fn();
    renderHook(() => useAnalyser(null, onFrame));
    flush();
    expect(onFrame).not.toHaveBeenCalled();
  });

  it("uses the latest onFrame without restarting the loop", () => {
    const a = vi.fn();
    const b = vi.fn();
    const { rerender } = renderHook(({ f }) => useAnalyser(an, f), { initialProps: { f: a } });
    rerender({ f: b });
    flush();
    expect(a).toHaveBeenCalledTimes(1);
    expect(b).toHaveBeenCalledTimes(1);
    expect(frames.size).toBe(1);
  });
});
