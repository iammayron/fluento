// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Dialog } from "./Dialog";

afterEach(cleanup);

const open = (onClose = vi.fn()) => {
  render(
    <Dialog onClose={onClose} labelledBy="t">
      <h2 id="t">Title</h2>
      <button>First</button>
    </Dialog>,
  );
  return onClose;
};

describe("Dialog", () => {
  it("is an aria-modal dialog named by its title, with focus on the first control", () => {
    open();
    const d = screen.getByRole("dialog", { name: "Title" });
    expect(d.getAttribute("aria-modal")).toBe("true");
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "First" }));
  });

  it("closes on Escape", () => {
    const onClose = open();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("closes on a backdrop click but not a panel click", () => {
    const onClose = open();
    fireEvent.click(screen.getByRole("dialog"));
    fireEvent.click(screen.getByText("Title"));
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("dialog").parentElement!);
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
