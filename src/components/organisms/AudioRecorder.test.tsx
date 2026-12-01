// @vitest-environment jsdom
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

const stop = vi.fn();
vi.mock("@/hooks/useVoiceRecorder", () => ({
  useVoiceRecorder: () => ({ start: vi.fn(), stop, cancel: vi.fn(), opening: false, recording: true, analyser: null }),
}));
vi.mock("@/hooks/useAnalyser", () => ({ useAnalyser: () => {} }));

const { AudioRecorder } = await import("./AudioRecorder");

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it("keeps counting when the parent re-renders with a new onSend mid-recording", () => {
  vi.useFakeTimers();
  const { rerender } = render(<AudioRecorder onSend={() => {}} />);
  act(() => void vi.advanceTimersByTime(5_000));
  expect(screen.getByText(/0:05/)).toBeTruthy();
  // The placement test passes an inline callback and re-renders whenever a background analysis finishes.
  rerender(<AudioRecorder onSend={() => {}} />);
  act(() => void vi.advanceTimersByTime(3_000));
  expect(screen.getByText(/0:08/)).toBeTruthy();
});
