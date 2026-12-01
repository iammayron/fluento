import { beforeEach, expect, test, vi } from "vitest";
import { auth } from "@/lib/auth";
import { db } from "@/db";
import { deletePrefix } from "@/lib/s3";
import { DELETE } from "./route";

vi.mock("@/lib/auth", () => ({ auth: vi.fn() }));
vi.mock("@/lib/s3", () => ({ deletePrefix: vi.fn(async () => {}) }));
const where = vi.fn(async () => {});
vi.mock("@/db", () => ({ db: { delete: vi.fn(() => ({ where })) } }));

beforeEach(() => vi.clearAllMocks());

test("401 and nothing deleted when signed out", async () => {
  vi.mocked(auth).mockResolvedValue(null as never);
  expect((await DELETE()).status).toBe(401);
  expect(deletePrefix).not.toHaveBeenCalled();
  expect(db.delete).not.toHaveBeenCalled();
});

test("deletes the user's S3 prefixes, then the user row", async () => {
  vi.mocked(auth).mockResolvedValue({ user: { id: "u1" } } as never);
  const res = await DELETE();
  expect(res.status).toBe(200);
  expect(await res.json()).toEqual({ ok: true });
  expect(vi.mocked(deletePrefix).mock.calls.map((c) => c[0]).sort()).toEqual(["avatars/u1/", "rec/u1/"]);
  expect(db.delete).toHaveBeenCalledTimes(1);
  expect(where).toHaveBeenCalledTimes(1);
});

test("an S3 failure keeps the user row (500, no DB delete)", async () => {
  vi.mocked(auth).mockResolvedValue({ user: { id: "u1" } } as never);
  vi.mocked(deletePrefix).mockRejectedValueOnce(new Error("s3 down"));
  vi.spyOn(console, "error").mockImplementation(() => {});
  expect((await DELETE()).status).toBe(500);
  expect(db.delete).not.toHaveBeenCalled();
});
