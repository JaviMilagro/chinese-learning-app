import { expect, test } from "vitest";
import { paperOf } from "./paper";
import {
  ANSWER_SEC,
  answer,
  begin,
  catchUp,
  endSection,
  heard,
  request,
  restore,
  startSection,
  turnTo,
  type Session,
} from "./session";
import { audio, item, testForm } from "./testPaper";

const paper = paperOf(testForm);
const NOW = 1_000_000;
const MIN = 60_000;
const [PIC, TALK, BANK, , CHAR] = testForm.items.map((item) => item.itemId) as [
  string,
  string,
  string,
  string,
  string,
];
const start = (delivery: Session["delivery"] = "paper") =>
  begin(paper, "id-1", delivery);
// The item heard out, and its window closed at `NOW`.
const skip = (session: Session, on = paper) =>
  catchUp(on, heard(on, session, 2, NOW - ANSWER_SEC * 1000), NOW);
// Through Listening, to the break before Reading.
const listened = (delivery?: Session["delivery"]) =>
  skip(skip(start(delivery)));
const reading = () => startSection(paper, listened(), NOW);

test("the answer window opens after the last play, and only then", () => {
  const once = heard(paper, start(), 1, NOW);
  expect(once.stage).toMatchObject({ heard: 1, closes: null });
  const twice = heard(paper, once, 2, NOW);
  expect(twice.stage).toMatchObject({ closes: NOW + ANSWER_SEC * 1000 });
  // The answer locks with the window.
  expect(answer(paper, twice, PIC, "A", NOW + 15_000)).toBe(twice);
  // Told again, or of more plays than there are, it leaves the window alone.
  expect(heard(paper, twice, 2, NOW + 5000)).toBe(twice);
  expect(heard(paper, twice, 3, NOW + 60_000)).toBe(twice);
  expect(heard(paper, once, 3, NOW)).toBe(once);
});

test("Listening goes on when the window closes, and never back", () => {
  let session = heard(paper, start(), 2, NOW);
  expect(catchUp(paper, session, NOW + 14_999)).toBe(session);
  session = catchUp(paper, session, NOW + 15_000);
  expect(session.stage).toEqual({
    at: "listening",
    step: 1,
    heard: 0,
    closes: null,
  });
  // Nothing closes it before its plays are heard, however long that takes.
  expect(catchUp(paper, session, NOW + 60 * MIN)).toBe(session);
});

test("only the item being heard can be answered, and its answer changed", () => {
  let session = answer(paper, start(), PIC, "A", NOW);
  session = answer(paper, session, PIC, "B", NOW);
  session = answer(paper, session, TALK, "C", NOW);
  expect(session.answers).toEqual({ [PIC]: "B" });
  session = skip(session);
  expect(answer(paper, session, PIC, "C", NOW)).toBe(session);
});

test("a full paper mock rests after Listening; others wait for a tap", () => {
  expect(listened().stage).toEqual({
    at: "break",
    next: "reading",
    until: NOW + 5 * MIN,
  });
  expect(listened("computer").stage).toMatchObject({ until: null });
  const session = listened();
  expect(catchUp(paper, session, NOW + 5 * MIN).stage).toEqual({
    at: "work",
    section: "reading",
    page: 0,
    deadline: NOW + 35 * MIN,
  });
  const computer = listened("computer");
  expect(catchUp(paper, computer, NOW + 60 * MIN)).toBe(computer);
});

test("a mini mock has no transfer pause", () => {
  const mini = paperOf({ ...testForm, length: "mini" });
  const begun = begin(mini, "id-2", "paper");
  expect(skip(skip(begun, mini), mini).stage).toEqual({
    at: "break",
    next: "reading",
    until: null,
  });
});

test("what closed the app for long starts when the learner is back", () => {
  const LATER = NOW + 24 * 60 * MIN;
  expect(catchUp(paper, listened(), LATER).stage).toMatchObject({
    at: "work",
    deadline: LATER + 30 * MIN,
  });
  const last = heard(paper, skip(start()), 2, NOW);
  expect(catchUp(paper, last, LATER).stage).toMatchObject({
    at: "break",
    until: LATER + 5 * MIN,
  });
});

test("a clock set back leaves no more than the full time", () => {
  const DAY = 24 * 60 * MIN;
  const window = heard(paper, start(), 2, NOW);
  expect(catchUp(paper, window, NOW - DAY).stage).toMatchObject({
    closes: NOW - DAY + ANSWER_SEC * 1000,
  });
  expect(catchUp(paper, reading(), NOW - DAY).stage).toMatchObject({
    deadline: NOW - DAY + 30 * MIN,
  });
  expect(catchUp(paper, listened(), NOW - DAY).stage).toMatchObject({
    until: NOW - DAY + 5 * MIN,
  });
  // With the clock as it was, nothing is changed.
  for (const session of [window, reading(), listened()])
    expect(catchUp(paper, session, NOW)).toBe(session);
});

test("a section's answers are free until its time is up, then frozen", () => {
  let session = answer(paper, reading(), BANK, "A", NOW);
  session = answer(paper, session, BANK, null, NOW);
  expect(session.answers).toEqual({});
  // A choice emptied is as blank as one never made.
  session = answer(paper, session, BANK, "A", NOW);
  session = answer(paper, session, BANK, "", NOW);
  expect(session.answers).toEqual({});
  session = answer(paper, session, BANK, "D", NOW);
  // Another section's item is not open.
  session = answer(paper, session, CHAR, "重", NOW);
  expect(session.answers).toEqual({ [BANK]: "D" });
  expect(answer(paper, session, BANK, "E", NOW + 30 * MIN)).toBe(session);
  // The clock hands it in, and says that it did.
  expect(catchUp(paper, session, NOW + 30 * MIN).stage).toEqual({
    at: "break",
    next: "writing",
    until: null,
    timeUp: true,
  });
  expect(endSection(paper, session, NOW).stage).not.toHaveProperty("timeUp");
});

test("a letter of a bank answers one question, and leaves the one that had it", () => {
  const second = testForm.items[3]?.itemId ?? "";
  let session = answer(paper, reading(), BANK, "A", NOW);
  session = answer(paper, session, second, "B", NOW);
  session = answer(paper, session, second, "A", NOW);
  expect(session.answers).toEqual({ [second]: "A" });
});

test("in Listening a letter may stay on two items", () => {
  const items = [1, 2].map((number) =>
    item("L1", number, "listen_pic_match", {
      stimulusId: "hsk3-full-1/L1/s1",
      audio: audio("one.mp4"),
    }),
  );
  const two = paperOf({ ...testForm, items });
  const [first = "", second = ""] = items.map((one) => one.itemId);
  let session = answer(two, begin(two, "id", "paper"), first, "A", NOW);
  session = answer(two, skip(session, two), second, "A", NOW);
  expect(session.answers).toEqual({ [first]: "A", [second]: "A" });
});

test("pages turn within the section", () => {
  const writing = startSection(paper, endSection(paper, reading(), NOW), NOW);
  expect(turnTo(paper, writing, 1).stage).toMatchObject({ page: 1 });
  for (const page of [-1, 2, 0.5])
    expect(turnTo(paper, writing, page)).toBe(writing);
});

test("after the last section it is done, and sent with every item", () => {
  let session = answer(paper, reading(), BANK, "B", NOW);
  session = startSection(paper, endSection(paper, session, NOW), NOW);
  session = answer(paper, session, CHAR, "", NOW);
  session = endSection(paper, session, NOW);
  expect(session.stage).toEqual({ at: "done" });
  const sent = request(paper, session);
  expect(sent).toMatchObject({
    id: "id-1",
    level: 3,
    length: "full",
    delivery: "paper",
    formId: "hsk3-full-1",
  });
  expect(sent.answers.map((one) => one.answer)).toEqual([
    null,
    null,
    "B",
    null,
    "",
    null,
  ]);
});

test("a change of the wrong stage does nothing", () => {
  const first = start();
  expect(endSection(paper, first, NOW)).toBe(first);
  expect(startSection(paper, first, NOW)).toBe(first);
  expect(turnTo(paper, first, 0)).toBe(first);
  const rest = listened();
  expect(heard(paper, rest, 2, NOW)).toBe(rest);
});

const paperFor = (formId: string) =>
  formId === testForm.formId ? paper : undefined;
// As it comes back from the device.
const kept = (session: object): unknown => JSON.parse(JSON.stringify(session));

test("a kept mock comes back as it was, in every stage", () => {
  const done = { ...start(), stage: { at: "done" } as const };
  for (const session of [
    heard(paper, start(), 1, NOW),
    listened(),
    reading(),
    done,
  ])
    expect(restore(kept(session), paperFor)).toEqual({ paper, session });
});

test("an item once picked stays so, with its answer or without", () => {
  const writing = startSection(paper, endSection(paper, reading(), NOW), NOW);
  const picked = answer(paper, writing, CHAR, "学", NOW, true);
  expect(picked.picked).toEqual([CHAR]);
  for (const value of ["好", null]) {
    const next = answer(paper, picked, CHAR, value, NOW, value !== null);
    expect(next.picked).toEqual([CHAR]);
    expect(restore(kept(next), paperFor)?.session.picked).toEqual([CHAR]);
  }
  expect(answer(paper, writing, CHAR, "学", NOW).picked).toBeUndefined();
});

test("what no longer fits a paper of the app is dropped", () => {
  const good = reading();
  const stage = good.stage;
  for (const bad of [
    null,
    "text",
    { ...good, formId: "hsk3-full-9" },
    { ...good, resultId: 1 },
    { ...good, delivery: "pen" },
    { ...good, answers: null },
    { ...good, answers: [] },
    { ...good, answers: 5 },
    { ...good, picked: CHAR },
    { ...good, picked: ["hsk2-full-9/W1/1"] },
    { ...good, answers: { gone: "A" } },
    { ...good, answers: { [BANK]: 1 } },
    { ...good, stage: null },
    { ...good, stage: { ...stage, page: 9 } },
    { ...good, stage: { ...stage, deadline: null } },
    { ...good, stage: { at: "break", next: "speaking", until: null } },
    { ...good, stage: { ...stage, at: "nonsense" } },
    { ...good, stage: { at: "nonsense", next: "reading", until: null } },
    { ...good, stage: { at: "break", next: "reading", until: "soon" } },
    ...[
      { step: 9 },
      { heard: -1 },
      { heard: 0.5 },
      { heard: 3 },
      // A window without its plays, plays without their window.
      { heard: 1, closes: NOW },
      { heard: 2 },
      { heard: 2, closes: "soon" },
    ].map((odd) => ({
      ...good,
      stage: { at: "listening", step: 0, heard: 0, closes: null, ...odd },
    })),
  ])
    expect(restore(bad === null ? bad : kept(bad as object), paperFor)).toBe(
      null,
    );
});
