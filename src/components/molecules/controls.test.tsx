// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { SegmentedControl } from "./SegmentedControl";
import { TranslationToggle } from "./TranslationToggle";
import { placePopover } from "./Popover";

afterEach(cleanup);

describe("SegmentedControl", () => {
  const opts = [
    { value: "pt", label: "PT" },
    { value: "en", label: "EN" },
  ] as const;

  it("marks the selected option and reports clicks", () => {
    const onChange = vi.fn();
    render(<SegmentedControl aria-label="Lang" options={[...opts]} value="pt" onChange={onChange} />);
    expect(screen.getByRole("radio", { name: "PT" }).getAttribute("aria-checked")).toBe("true");
    expect(screen.getByRole("radio", { name: "EN" }).getAttribute("aria-checked")).toBe("false");
    fireEvent.click(screen.getByRole("radio", { name: "EN" }));
    expect(onChange).toHaveBeenCalledWith("en");
  });

  it("moves with arrow keys, wrapping around", () => {
    const onChange = vi.fn();
    render(<SegmentedControl aria-label="Lang" options={[...opts]} value="pt" onChange={onChange} />);
    fireEvent.keyDown(screen.getByRole("radio", { name: "PT" }), { key: "ArrowLeft" });
    expect(onChange).toHaveBeenCalledWith("en");
  });

  it("keeps the first option tabbable when the value matches none", () => {
    render(<SegmentedControl aria-label="Lang" options={[...opts]} value={"fr" as "pt"} onChange={() => {}} />);
    expect(screen.getByRole("radio", { name: "PT" }).tabIndex).toBe(0);
    expect(screen.getByRole("radio", { name: "EN" }).tabIndex).toBe(-1);
  });
});

describe("TranslationToggle", () => {
  it("reflects pressed in aria-pressed and toggles on click", () => {
    const onToggle = vi.fn();
    const { rerender } = render(<TranslationToggle pressed={false} onToggle={onToggle} />);
    const b = screen.getByRole("button", { name: "PT" });
    expect(b.getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(b);
    expect(onToggle).toHaveBeenCalledTimes(1);
    rerender(<TranslationToggle pressed onToggle={onToggle} />);
    expect(b.getAttribute("aria-pressed")).toBe("true");
  });
});

describe("placePopover", () => {
  const rect = (left: number, top: number, w = 40, h = 20) => ({ left, top, width: w, height: h, right: left + w, bottom: top + h }) as DOMRect;

  it("centres below the anchor", () => {
    expect(placePopover(rect(480, 100), 300, 150, 1000, 800)).toEqual({ left: 350, top: 128 });
  });

  it("clamps to the viewport edge and flips above near the bottom", () => {
    expect(placePopover(rect(0, 700), 300, 150, 1000, 800)).toEqual({ left: 8, top: 542 });
  });
});
