import { afterEach, expect, test, vi } from "vitest";
import { postJson, requestJson } from "./apiClient";

const reply = (status: number, body: unknown) =>
  vi.stubGlobal("fetch", vi.fn(async () => new Response(typeof body === "string" ? body : JSON.stringify(body), { status })));

afterEach(() => vi.unstubAllGlobals());

test("ok: returns the body and sends JSON", async () => {
  reply(200, { url: "/a.webp" });
  expect(await postJson("/api/avatars", { name: "Liam" }, "form.photoFailed")).toEqual({ url: "/a.webp" });
  const [url, init] = vi.mocked(fetch).mock.calls[0];
  expect(url).toBe("/api/avatars");
  expect(init).toMatchObject({ method: "POST", body: '{"name":"Liam"}', headers: { "Content-Type": "application/json" } });
});

test("FormData goes through untouched, without a JSON content type", async () => {
  reply(200, {});
  const form = new FormData();
  await postJson("/api/placement/answer", form, "placement.evalFailed");
  expect(vi.mocked(fetch).mock.calls[0][1]).toEqual({ method: "POST", body: form });
});

test("error: translates a server i18n key, shows plain text as is", async () => {
  reply(400, { error: "form.photoFailed" });
  await expect(postJson("/x", {}, "form.saveError")).rejects.toThrow("Falha ao gerar a foto.");
  reply(400, { error: "Professor inválido." });
  await expect(requestJson("/x", {}, "form.saveError")).rejects.toThrow("Professor inválido.");
});

test("error without a body message falls back to fallbackKey", async () => {
  reply(500, "<html>boom</html>");
  await expect(requestJson("/x", {}, "teachers.saveError")).rejects.toThrow("Erro ao salvar professor.");
});
