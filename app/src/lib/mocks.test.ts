import { expect, test } from "vitest";
import type { MockForm } from "./content-types";
import { hasMock, loadForm, paperIds, paperLength } from "./mocks";

// docs/contracts/content.md: a paper is named by its level and length.
test.each(["full", "mini"])("a %s paper is a mock of its level", (length) => {
  const papers = [`/data/content/exams/hsk2-${length}-1.json`];
  expect(hasMock(2, papers)).toBe(true);
  expect(hasMock(1, papers)).toBe(false);
  expect(hasMock(3, papers)).toBe(false);
});

test("the level is read from the file's name, not from its folders", () => {
  expect(hasMock(3, ["/hsk3-papers/hsk1-full-1.json"])).toBe(false);
});

test("no paper, no mock", () => {
  expect(hasMock(1, [])).toBe(false);
});

// HSK 7–9 has no paper yet (docs/build-plan.md): the app's own files are asked.
test("the app's own papers are asked unless others are given", () => {
  expect(hasMock(7)).toBe(false);
});

test("the papers of a level and a length, by their names", () => {
  const papers = ["hsk1-full-1", "hsk1-mini-1", "hsk2-full-1", "hsk1-full-2"]
    .map((name) => `/exams/${name}.json`)
    .reverse();
  expect(paperIds(1, "full", papers)).toEqual(["hsk1-full-2", "hsk1-full-1"]);
  expect(paperIds(2, "mini", papers)).toEqual([]);
});

test("a paper is read by its name, and one the app lacks is undefined", async () => {
  const paper = { formId: "hsk3-full-1" } as MockForm;
  const files = {
    // Before it, a name that only begins the same.
    "/x/hsk3-full-10.json": () => Promise.reject(new Error("not this one")),
    "/x/hsk3-full-1.json": () => Promise.resolve(paper),
  };
  expect(await loadForm("hsk3-full-1", files)).toBe(paper);
  expect(await loadForm("hsk3-full-2", files)).toBeUndefined();
});

test("every paper the app ships is read by its name", async () => {
  const shipped = [1, 2, 3].flatMap((level) => paperIds(level));
  expect(shipped).not.toEqual([]);
  for (const id of shipped) expect((await loadForm(id))?.formId).toBe(id);
});

test.each(["full", "mini"])("a paper's name says it is %s", (length) => {
  expect(paperLength(`hsk2-${length}-3`)).toBe(length);
});
