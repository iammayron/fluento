import { describe, expect, it } from "vitest";
import { base64ToBlob } from "./audioStore";
import { encodeWav } from "./wav";

describe("encodeWav", () => {
  it("writes a 16-bit mono PCM header and clamps/scales samples", async () => {
    const samples = new Float32Array([0, 1, -1, 2, -2, 0.5]);
    const blob = encodeWav(samples, 16000);
    expect(blob.type).toBe("audio/wav");
    expect(blob.size).toBe(44 + 2 * samples.length);

    const v = new DataView(await blob.arrayBuffer());
    const str = (o: number) => String.fromCharCode(...new Uint8Array(v.buffer, o, 4));
    expect([str(0), str(8), str(12), str(36)]).toEqual(["RIFF", "WAVE", "fmt ", "data"]);
    expect(v.getUint32(4, true)).toBe(36 + 2 * samples.length);
    expect(v.getUint32(16, true)).toBe(16); // fmt chunk size
    expect(v.getUint16(20, true)).toBe(1); // PCM
    expect(v.getUint16(22, true)).toBe(1); // mono
    expect(v.getUint32(24, true)).toBe(16000);
    expect(v.getUint32(28, true)).toBe(32000); // byte rate
    expect(v.getUint16(32, true)).toBe(2); // block align
    expect(v.getUint16(34, true)).toBe(16); // bits
    expect(v.getUint32(40, true)).toBe(2 * samples.length);

    const pcm = Array.from({ length: samples.length }, (_, i) => v.getInt16(44 + i * 2, true));
    expect(pcm).toEqual([0, 32767, -32768, 32767, -32768, 16383]);
  });

  it("handles an empty recording", () => {
    expect(encodeWav(new Float32Array(0), 16000).size).toBe(44);
  });
});

describe("base64ToBlob", () => {
  it("decodes bytes and keeps the mime type", async () => {
    const blob = base64ToBlob(Buffer.from([0, 255, 128]).toString("base64"), "audio/wav");
    expect(blob.type).toBe("audio/wav");
    expect(Array.from(new Uint8Array(await blob.arrayBuffer()))).toEqual([0, 255, 128]);
  });
});
