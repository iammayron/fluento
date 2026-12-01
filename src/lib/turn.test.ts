import { describe, expect, it } from "vitest";
import { readTurn } from "./turn";
import type { TurnEvent } from "./types";

const enc = new TextEncoder();
/** A streamed 200 response that delivers the given chunks one by one. */
const stream = (chunks: (string | Uint8Array)[]) =>
  new Response(
    new ReadableStream({
      start(c) {
        for (const x of chunks) c.enqueue(typeof x === "string" ? enc.encode(x) : x);
        c.close();
      },
    }),
  );
const read = async (res: Response) => {
  const out: TurnEvent[] = [];
  await readTurn(res, (e) => out.push(e));
  return out;
};

const reply = { type: "reply", raw_transcript: "hi", english_text: "Hello!", portuguese_translation: "Olá!" };
const err = { type: "error", part: "evaluation", error: "boom" };

describe("readTurn", () => {
  it("joins a line split across chunks", async () => {
    const line = JSON.stringify(reply);
    expect(await read(stream([line.slice(0, 10), line.slice(10, 30), `${line.slice(30)}\n`]))).toEqual([reply]);
  });

  it("decodes a multi-byte character split across chunks", async () => {
    const bytes = enc.encode(`${JSON.stringify({ ...reply, portuguese_translation: "é" })}\n`);
    const cut = bytes.indexOf(0xc3) + 1; // between the two bytes of "é"
    expect((await read(stream([bytes.slice(0, cut), bytes.slice(cut)])))[0]).toMatchObject({ portuguese_translation: "é" });
  });

  it("reads several lines from one chunk and skips blank ones", async () => {
    expect(await read(stream([`${JSON.stringify(reply)}\n\n   \n${JSON.stringify(err)}\n`]))).toEqual([reply, err]);
  });

  it("throws on a malformed line", async () => {
    await expect(read(stream(["{not json}\n"]))).rejects.toThrow(SyntaxError);
  });

  it("drops a last line that has no trailing newline", async () => {
    // Pinned current behaviour: the route always ends each event with "\n", so this never loses a real event today.
    expect(await read(stream([`${JSON.stringify(reply)}\n${JSON.stringify(err)}`]))).toEqual([reply]);
  });

  it("throws the server's error on a non-ok response", async () => {
    await expect(read(new Response(JSON.stringify({ error: "Áudio muito grande." }), { status: 413 }))).rejects.toThrow("Áudio muito grande.");
  });

  it("falls back to a generic error when the body isn't JSON or has no error", async () => {
    await expect(read(new Response("<html>", { status: 500 }))).rejects.toThrow("Erro ao processar áudio.");
    await expect(read(new Response("{}", { status: 500 }))).rejects.toThrow("Erro ao processar áudio.");
  });

  it("throws when an ok response has no body", async () => {
    await expect(read(new Response(null, { status: 200 }))).rejects.toThrow("Erro ao processar áudio.");
  });
});
