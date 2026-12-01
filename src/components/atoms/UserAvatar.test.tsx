// @vitest-environment jsdom
import { afterEach, expect, test } from "vitest";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { UserAvatar } from "./UserAvatar";

afterEach(cleanup);

test("renders the photo without a referrer", () => {
  const { container } = render(<UserAvatar src="https://lh3.googleusercontent.com/a/x" name="Ana" />);
  const img = container.querySelector("img")!;
  expect(img.getAttribute("src")).toBe("https://lh3.googleusercontent.com/a/x");
  expect(img.getAttribute("referrerpolicy")).toBe("no-referrer");
});

test("falls back to the initial when there is no photo or it fails to load", () => {
  const { container, rerender } = render(<UserAvatar name="ana" />);
  expect(container.textContent).toBe("A");
  rerender(<UserAvatar src="https://x/broken.png" name="bruno" />);
  fireEvent.error(container.querySelector("img")!);
  expect(container.querySelector("img")).toBeNull();
  expect(container.textContent).toBe("B");
  rerender(<UserAvatar name="  " />);
  expect(container.textContent).toBe("?");
});
