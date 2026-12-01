import { expect, test } from "vitest";
import { cn } from "./cn";

test("cn joins truthy parts", () => {
  expect(cn("a", false, null, undefined, "", "b")).toBe("a b");
});
