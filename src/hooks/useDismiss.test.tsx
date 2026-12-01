// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { useRef } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useDismiss } from "./useDismiss";

afterEach(cleanup);

function Menu({ onDismiss, enabled, capture }: { onDismiss: () => void; enabled?: boolean; capture?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useDismiss(ref, onDismiss, { enabled, capture });
  return (
    <div>
      <div ref={ref}>inside</div>
      <span>outside</span>
    </div>
  );
}

describe("useDismiss", () => {
  it("dismisses on Escape and on pointerdown outside", () => {
    const fn = vi.fn();
    render(<Menu onDismiss={fn} />);
    fireEvent.keyDown(document, { key: "Escape" });
    fireEvent.pointerDown(screen.getByText("outside"));
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it("ignores pointerdown inside and other keys", () => {
    const fn = vi.fn();
    render(<Menu onDismiss={fn} />);
    fireEvent.pointerDown(screen.getByText("inside"));
    fireEvent.keyDown(document, { key: "Enter" });
    expect(fn).not.toHaveBeenCalled();
  });

  it("does nothing while disabled", () => {
    const fn = vi.fn();
    render(<Menu onDismiss={fn} enabled={false} />);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(fn).not.toHaveBeenCalled();
  });

  it("in capture mode stops Escape before bubble listeners see it", () => {
    const fn = vi.fn();
    const outer = vi.fn();
    document.addEventListener("keydown", outer);
    render(<Menu onDismiss={fn} capture />);
    fireEvent.keyDown(screen.getByText("inside"), { key: "Escape" });
    document.removeEventListener("keydown", outer);
    expect(fn).toHaveBeenCalledTimes(1);
    expect(outer).not.toHaveBeenCalled();
  });
});
