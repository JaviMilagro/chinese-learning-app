// A topic is kept from clip to clip: docs/listening.md §3.

import { fireEvent, screen } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import * as audio from "../../lib/audio";
import { fakeMedia, tap } from "../../lib/test-media";
import { open } from "./testing";

// Six clips at HSK 1, Food and Travel in turn: each a released clip under
// another name, length and topic.
vi.mock("../../../../data/content/listening/clips.json", async (original) => {
  const { default: released } = await original<{
    default: { lines: object[] }[];
  }>();
  const [base] = released;
  const topics = ["Daily Life: Dining", "Daily Life: Transport and travel"];
  return {
    default: Array.from({ length: 6 }, (_, i) => ({
      ...base,
      id: `hsk1-c${String(i)}`,
      topics: [topics[i % 2]],
      titleEn: `Clip ${String(i)}`,
      lines: [{ ...base?.lines[0], startSec: 0, endSec: 10 + i }],
    })),
  };
});

beforeEach(() => {
  fakeMedia();
  vi.spyOn(audio, "prefetchClips").mockResolvedValue();
});

const title = async () =>
  (await screen.findByRole("heading", { level: 1 })).textContent;
async function finishClip() {
  await tap(/^Answer questions/);
  while (screen.queryByRole("button", { name: "Skip to next question" }))
    await tap("Skip to next question");
  await tap("Skip and see results");
}

test("a topic is still kept after the second Next clip", async () => {
  await open(1, "/listening/topic?t=food");
  fireEvent.click(await screen.findByRole("link", { name: "Listen" }));
  const heard = [await title()];
  for (const next of ["Clip 2", "Clip 4"]) {
    await finishClip();
    // What was finished is stored a moment later.
    await vi.waitFor(() => {
      expect(document.body).toHaveTextContent(`Next: ${next}`);
    });
    await tap("Next clip");
    heard.push(await title());
  }
  expect(heard).toEqual(["Clip 0", "Clip 2", "Clip 4"]);
});
