// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { Button } from "./Button";
import { IconButton } from "./IconButton";

afterEach(cleanup);

describe("Button", () => {
  it("defaults to a primary md button of type=button", () => {
    render(<Button>Save</Button>);
    const b = screen.getByRole("button", { name: "Save" });
    expect(b.getAttribute("type")).toBe("button");
    expect(b.className).toContain("bg-accent");
    expect(b.className).toContain("hover:bg-accent-hover");
    expect(b.className).toContain("px-4");
    expect(b.className).toContain("rounded-lg");
  });

  it("applies variant, size, pill and extra classes", () => {
    render(<Button variant="danger" size="sm" pill className="w-full">Delete</Button>);
    const c = screen.getByRole("button").className;
    expect(c).toContain("bg-danger");
    expect(c).toContain("px-3");
    expect(c).toContain("rounded-full");
    expect(c).not.toContain("rounded-lg");
    expect(c).toContain("w-full");
  });

  it("is disabled with the standard dimming", () => {
    render(<Button disabled>Go</Button>);
    const b = screen.getByRole("button") as HTMLButtonElement;
    expect(b.disabled).toBe(true);
    expect(b.className).toContain("disabled:opacity-50");
  });
});

describe("IconButton", () => {
  it("is named by its aria-label", () => {
    render(<IconButton aria-label="Close">x</IconButton>);
    expect(screen.getByRole("button", { name: "Close" })).toBeTruthy();
  });
});
