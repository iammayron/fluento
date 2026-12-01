import { describe, expect, it } from "vitest";
import { hrefFor, langOf, tFor } from "./server";

describe("tFor", () => {
  it("defaults to pt", () => {
    expect(tFor(undefined)("login.title")).toBe(tFor("pt")("login.title"));
    expect(tFor(undefined)("sidebar.newChat")).toBe("Nova conversa");
  });
  it("uses en for ?lang=en", () => {
    expect(tFor("en")("sidebar.newChat")).toBe("New conversation");
  });
  it("falls back to pt for unknown or repeated params", () => {
    expect(tFor("fr")("sidebar.newChat")).toBe("Nova conversa");
    expect(tFor(["en", "pt"])("sidebar.newChat")).toBe("Nova conversa");
    expect(langOf("EN")).toBe("pt");
  });
  it("interpolates vars and leaves unknown ones", () => {
    expect(tFor("pt")("landing.copyright", { year: 2026 })).toBe("© 2026 Fluento");
    expect(tFor("en")("landing.copyright")).toBe("© {year} Fluento");
  });
});

describe("hrefFor", () => {
  it("adds ?lang=en only for en", () => {
    expect(hrefFor("pt")("/terms")).toBe("/terms");
    expect(hrefFor("en")("/terms")).toBe("/terms?lang=en");
  });
});
