import { afterEach, expect, test, vi } from "vitest";
import { load } from "./strokes";

const data = { strokes: ["M 0 0"], medians: [[[0, 0]]] };
const fetchMock = vi.fn<typeof fetch>();
vi.stubGlobal("fetch", fetchMock);
afterEach(() => fetchMock.mockReset());

// docs/code-standards.md §1, strokes.
test("fetches the encoded URL once and returns the same object", async () => {
  fetchMock.mockResolvedValue(Response.json(data));
  const first = await load("爱");
  expect(await load("爱")).toBe(first);
  expect(first).toEqual(data);
  expect(fetchMock.mock.calls).toEqual([["/strokes/%E7%88%B1.json"]]);
});

test("a failed load is tried again", async () => {
  fetchMock.mockResolvedValueOnce(new Response(null, { status: 404 }));
  await expect(load("八")).rejects.toThrow("no stroke data for 八");
  fetchMock.mockResolvedValueOnce(Response.json(data));
  await expect(load("八")).resolves.toEqual(data);
});
