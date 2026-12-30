// From one clip to the next: docs/listening.md §3, §4.4.

import { fireEvent, screen, within } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import * as audio from "../../lib/audio";
import { button, fakeMedia, tap } from "../../lib/test-media";
import { clipById } from "./clips";
import { completed, open } from "./testing";

// The clips of the first release: these tests count on what a level and a topic of them hold, and a
// later batch adds to both.
vi.mock("../../../../data/content/listening/clips.json", async (original) => {
  const first =
    /^hsk(1-(rest|weather|fruit)|2-(subway|way|trip)|3-(dialogue-(cafe|office)|monologue-train))$/;
  const { default: all } = await original<{ default: { id: string }[] }>();
  return { default: all.filter((clip) => first.test(clip.id)) };
});

let media: ReturnType<typeof fakeMedia>;
beforeEach(() => {
  media = fakeMedia();
  // As WebKit moves it (docs/contracts/app.md, Recorded audio).
  media.moving = true;
  vi.spyOn(audio, "prefetchClips").mockResolvedValue();
});

const DAY = 86_400_000;
const at = (days: number) => new Date(Date.now() + days * DAY).toISOString();
const heading = () => screen.findByRole("heading", { level: 1 });
const listen = async () =>
  fireEvent.click(await screen.findByRole("link", { name: "Listen" }));

// Skips every question of the clip on screen.
async function finishClip() {
  await heading();
  await tap(/^Answer questions/);
  while (screen.queryByRole("button", { name: "Skip to next question" }))
    await tap("Skip to next question");
  await tap("Skip and see results");
}
const dock = () =>
  button("Listen again").closest("[data-long]")?.textContent ?? "";

test("Next clip opens the next, in place, and Back leads to the hub", async () => {
  await open(1);
  await listen();
  await finishClip();
  const entries = history.length;
  // Weather today was the card's: the next is of another topic.
  expect(dock()).toMatch(/^Next: Buying fruit · 0:13/);
  await tap("Next clip");
  expect(await heading()).toHaveTextContent("Buying fruit");
  expect(document.activeElement).toBe(await heading());
  expect(history.length).toBe(entries);
  // No autoplay: the first sound comes straight from the tap on Play.
  expect(media.played).toHaveLength(0);
  fireEvent.click(button("Play clip"));
  expect(media.played).toEqual(["r9/full_hsk1-fruit.mp4"]);
  fireEvent.click(button("Back to Listening"));
  expect(
    await screen.findByRole("region", { name: "Next clip" }),
  ).toBeInTheDocument();
  expect(location.pathname).toBe("/listening");
});

test("a topic stays in that topic", async () => {
  // Buying fruit is the only clip of Shopping; a topic of HSK 2 has three.
  await open(2, "/listening/topic?t=travel");
  await listen();
  await finishClip();
  await tap("Next clip");
  await heading();
  await finishClip();
  await tap("Back to Listening");
  expect(
    await screen.findByRole("region", { name: "Next clip in Travel" }),
  ).toBeInTheDocument();
  expect(location.search).toBe("?t=travel");
});

test("To review gives the next due clip, then the level's next", async () => {
  completed("hsk1-rest", { dueAt: at(-3), lastReviewedAt: at(-9) });
  completed("hsk1-fruit", { dueAt: at(-1), lastReviewedAt: at(-9) });
  await open(1);
  await tap_link(/^To review/);
  await finishClip();
  expect(dock()).toMatch(/^Next: Buying fruit/);
  await tap("Next clip");
  await finishClip();
  // Both were finished today: the level's next is the one not heard.
  await vi.waitFor(() => {
    expect(dock()).toMatch(/^Next: Weather today/);
  });
});

const tap_link = async (name: RegExp) =>
  fireEvent.click(await screen.findByRole("link", { name }));

test("after an attempt the next clips are fetched ahead", async () => {
  await open(1, "/listening/clip?clip=hsk1-rest");
  await finishClip();
  await vi.waitFor(() => {
    expect(vi.mocked(audio.prefetchClips).mock.calls.flat(2)).toContain(
      clipById("hsk1-fruit")?.audio.full,
    );
  });
});

test("a clip opened by its address goes Back to the hub", async () => {
  await open(1, "/listening/clip?clip=hsk1-fruit");
  await finishClip();
  expect(dock()).toMatch(/^Next: /);
  await tap("Back to Listening");
  expect(location.pathname).toBe("/listening");
});

test("the only clip of a topic offers Listen again alone", async () => {
  await open(1, "/listening/topic?t=shopping");
  await listen();
  await finishClip();
  expect(screen.queryByRole("button", { name: "Next clip" })).toBeNull();
  expect(dock()).toBe("Listen again");
});

test("Exam conditions stay on through Next clip and Listen again", async () => {
  await open(1);
  await listen();
  await heading();
  const exam = () => screen.getByRole("switch", { name: "Exam conditions" });
  fireEvent.click(exam());
  await finishClip();
  expect(dock()).toMatch(/· Exam conditions/);
  await tap("Next clip");
  await heading();
  expect(exam()).toBeChecked();
  await finishClip();
  await tap("Listen again");
  expect(exam()).toBeChecked();
  // Until the learner switches it off.
  fireEvent.click(exam());
  await finishClip();
  expect(dock()).not.toMatch(/Exam conditions/);
});

test("Exam conditions end once the learner leaves the clip screens", async () => {
  await open(1);
  await listen();
  await heading();
  fireEvent.click(screen.getByRole("switch", { name: "Exam conditions" }));
  await tap("Back to Listening");
  await listen();
  await heading();
  expect(
    screen.getByRole("switch", { name: "Exam conditions" }),
  ).not.toBeChecked();
});

test("a finished clip is kept on the device, and clears a miss", async () => {
  completed("hsk1-rest", {
    lastRating: "again",
    lastReviewedAt: at(-3),
    dueAt: at(3),
  });
  await open(1, "/listening/topic?t=food");
  const card = async () =>
    screen.findByRole("region", { name: "Next clip in Food" });
  expect(await card()).toHaveTextContent("You missed some");
  await listen();
  await heading();
  await tap(/^Answer questions/);
  // All three right: the clip is not due, so this writes no row.
  const questions = clipById("hsk1-rest")?.questions ?? [];
  for (const [i, question] of questions.entries()) {
    const options = screen.getByRole("group", { name: "Answer choices" });
    fireEvent.click(
      within(options).getAllByRole("button")[question.correct] as HTMLElement,
    );
    if (i < questions.length - 1) await tap("Next question");
  }
  await tap(/^See results/);
  await tap("Back to Listening");
  await vi.waitFor(async () => {
    expect(await card()).toHaveTextContent("Heard today");
  });
});
