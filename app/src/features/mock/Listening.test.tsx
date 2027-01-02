// docs/test-me.md §6 and §10, on a small test paper.

import { act, fireEvent, render, screen } from "@testing-library/react";
import { BrowserRouter } from "react-router";
import { beforeEach, expect, test, vi } from "vitest";
import { standInForDialog } from "../../ui/test-dialog";
import type { MockForm, MockStimulus } from "../../lib/content-types";
import { button, fakeMedia, tap } from "../../lib/test-media";
import { Running } from "./Mock";
import { paperOf } from "./paper";
import { begin, type Session } from "./session";
import { audio, item, testForm } from "./testPaper";

const option = (key: "A" | "B", more: object) => ({
  key,
  word: null,
  pinyin: null,
  meaning: null,
  ...more,
});
const form: MockForm = {
  ...testForm,
  stimuli: [
    {
      ...(testForm.stimuli[1] as MockStimulus),
      stimulusId: "talk",
      audio: audio("talk.mp4", 7),
    },
  ],
  items: [
    item("L1", 1, "listen_pic_choice", {
      audio: audio("one.mp4"),
      options: [
        option("A", { image: "a.webp" }),
        option("B", { image: "b.webp" }),
      ],
    }),
    item("L2", 1, "listen_q_reply", {
      audio: audio("two.mp4"),
      showPinyin: "all",
      options: [
        option("A", { word: "好的。", pinyin: "Hǎo de." }),
        option("B", { word: "不好。", pinyin: "Bù hǎo." }),
      ],
    }),
    item("L3", 1, "listen_text_choice", {
      stimulusId: "talk",
      audio: audio("question.mp4"),
      options: [option("A", { word: "八点", pinyin: "bā diǎn" })],
    }),
  ],
};
const paper = paperOf(form);
const [FIRST, SECOND] = form.items.map((one) => one.itemId) as [string, string];

let media: ReturnType<typeof fakeMedia>;
beforeEach(() => {
  vi.useFakeTimers();
  media = fakeMedia();
  standInForDialog();
});

const wait = async (seconds: number) => {
  await act(() => vi.advanceTimersByTimeAsync(seconds * 1000));
};
async function open(more: Partial<Session> = {}, on = paper) {
  const save = vi.fn<
    (session: Session | null, heldBy?: string) => Promise<void>
  >(() => Promise.resolve());
  const take = vi.fn();
  const initial = { ...begin(on, "id", "paper"), ...more };
  const screenOf = (held: unknown) => (
    <BrowserRouter>
      <Running
        paper={on}
        initial={initial}
        kept={held}
        save={save}
        onTake={take}
      />
    </BrowserRouter>
  );
  const { rerender } = render(screenOf(null));
  await wait(0);
  // What the device holds changes.
  const hold = (held: unknown) => {
    rerender(screenOf(held));
  };
  return { save, take, hold, kept: () => save.mock.lastCall?.[0] };
}
const shown = (text: string) => screen.queryByText(text);
// The first status is the recording's; each option has one of its own.
const status = () => screen.getAllByRole("status")[0]?.textContent;
const playOut = async () => {
  media.end();
  await wait(6);
  media.end();
};

test("an item plays twice by itself, is answered, and gives way to the next", async () => {
  const { kept } = await open();
  expect(media.played).toEqual(["one.mp4"]);
  expect(status()).toBe("Playing 1 of 2");
  // Nothing to pause, repeat or slow down: the only buttons are the answers
  // and the way out.
  expect(screen.getAllByRole("button")).toHaveLength(3);
  fireEvent.click(button("Picture A"));
  fireEvent.click(button("Picture B"));
  expect(button("Picture B").getAttribute("aria-pressed")).toBe("true");
  await playOut();
  expect(media.played).toEqual(["one.mp4", "one.mp4"]);
  expect(status()).toBe("Answer now · 15s");
  await wait(14);
  expect(status()).toBe("Answer now · 1s");
  await wait(1);
  // The next item starts its own recording.
  await wait(0);
  expect(media.played.at(-1)).toBe("two.mp4");
  expect(kept()).toMatchObject({
    answers: { [FIRST]: "B" },
    stage: { step: 1, heard: 0 },
  });
});

// WebKit: the time of a playing clip moves at every read. The browser wants a
// tap, as on the iPhone where this crashed.
test("the tap that starts the recording, while its time moves", async () => {
  media.moving = true;
  media.play.mockRejectedValueOnce(
    new DOMException("refused", "NotAllowedError"),
  );
  await open();
  await tap("Start the recording");
  media.reach(1);
  expect(status()).toBe("Playing 1 of 2");
});

test("replies are Chinese with their pinyin, and nothing marks them", async () => {
  await open({ stage: { at: "listening", step: 1, heard: 0, closes: null } });
  expect(shown("Hǎo de.")).not.toBeNull();
  fireEvent.click(button(/好的/));
  expect(button(/好的/).getAttribute("aria-pressed")).toBe("true");
  expect(screen.queryByText(/Correct|Wrong/)).toBeNull();
});

test("after a reload the plays heard are not given again", async () => {
  await open({
    stage: { at: "listening", step: 0, heard: 1, closes: null },
  });
  expect(status()).toBe("Playing 2 of 2");
  media.end();
  expect(status()).toBe("Answer now · 15s");
  expect(media.played).toEqual(["one.mp4"]);
});

test("a window that closed while the app was shut has moved on", async () => {
  const stage = { at: "listening", step: 0, heard: 2, closes: 0 } as const;
  await open({ stage, answers: { [FIRST]: "A" } });
  expect(media.played).toEqual(["two.mp4"]);
});

test("a cut-off recording waits for the learner to go on", async () => {
  await open();
  media.reach(1);
  media.interrupt();
  expect(status()).toBe("Paused");
  await tap("Continue");
  expect(status()).toBe("Playing 1 of 2");
});

test("after the last item of a paper with no more, the mock is over", async () => {
  const { kept } = await open({
    stage: { at: "listening", step: 2, heard: 1, closes: null },
  });
  // The last play of the dialogue, and then its question.
  media.end();
  await wait(3);
  media.end();
  await wait(15);
  expect(screen.getByRole("heading").textContent).toBe("The mock is over");
  expect(kept()?.stage).toEqual({ at: "done" });
  expect(kept()?.answers[SECOND]).toBeUndefined();
});

test("leaving asks first, and drops the mock", async () => {
  const { save, hold, kept } = await open();
  // The device has this tab's copy.
  const mine = kept() as Session & { tab: string };
  hold(mine);
  const dropped = () => save.mock.calls.filter(([session]) => session === null);
  await tap("Leave the mock");
  await tap("Cancel");
  expect(dropped()).toEqual([]);
  await tap("Leave the mock");
  await wait(1);
  await tap("Leave");
  // Dropped only while it is still this tab's.
  expect(save).toHaveBeenLastCalledWith(null, mine.tab);
});

test("a tab that another has taken over stops, and writes no more", async () => {
  const { save, take, hold, kept } = await open();
  const mine = kept();
  hold(mine);
  const writes = save.mock.calls.length;
  hold({ ...mine, tab: "another" });
  expect(shown("Open in another tab")).not.toBeNull();
  await wait(60);
  expect(save.mock.calls.length).toBe(writes);
  fireEvent.click(button("Continue here"));
  expect(take).toHaveBeenCalledOnce();
});

test("a clock set back does not stretch the answer window", async () => {
  const closes = Date.now() + 3_600_000;
  const { kept } = await open({
    stage: { at: "listening", step: 0, heard: 2, closes },
  });
  expect(status()).toBe("Answer now · 15s");
  expect(kept()).toMatchObject({ stage: { closes: Date.now() + 15_000 } });
});

test("a mock left in another tab is lost to this one too", async () => {
  const { hold, kept } = await open();
  hold(kept());
  hold(null);
  expect(shown("Open in another tab")).not.toBeNull();
});

test("a dialogue is followed by its question, after its own quiet", async () => {
  await open({ stage: { at: "listening", step: 2, heard: 0, closes: null } });
  media.end();
  await wait(3);
  expect(media.played).toEqual(["talk.mp4", "question.mp4"]);
  media.end();
  await wait(6);
  expect(media.played).toHaveLength(2);
  await wait(1);
  expect(media.played.at(-1)).toBe("talk.mp4");
});

test.each([
  [
    "Start the recording",
    () => {
      media.play.mockRejectedValueOnce(
        new DOMException("refused", "NotAllowedError"),
      );
    },
  ],
  ["Retry clip", () => {}],
])("%s plays it and keeps the focus on the question", async (name, before) => {
  before();
  await open();
  if (name === "Retry clip") media.fail();
  // As a keyboard reaches it: the focus is on the button that goes.
  button(name).focus();
  await tap(name);
  expect(status()).toBe("Playing 1 of 2");
  expect(document.activeElement).toBe(screen.getByRole("heading"));
  expect(screen.getByRole("heading").textContent).toBe(
    "第 1 题 · 听句子，选图片",
  );
});

// docs/test-me.md §6: at HSK 1 and 2 only.
test.each([
  [2, "dìtítīngjùzixuǎntúpiàn"],
  [3, ""],
] as const)(
  "the line over a question heard at HSK %i",
  async (level, spelt) => {
    await open({}, paperOf({ ...form, level }));
    const line = screen.getByRole("heading");
    expect(
      [...line.querySelectorAll("rt")].map((one) => one.textContent).join(""),
    ).toBe(spelt);
  },
);

test("a clock set back while the screen is open adds no time", async () => {
  await open();
  await playOut();
  vi.setSystemTime(Date.now() - 3_600_000);
  await wait(2);
  expect(status()).toMatch(/Answer now · 1[45]s/);
});

test("the seconds are seen, not read out one by one", async () => {
  await open();
  await playOut();
  expect(
    screen.getByText("15", { exact: false }).closest("[aria-hidden]"),
  ).not.toBeNull();
});

test("pinyin shows only where the paper says", async () => {
  await open({ stage: { at: "listening", step: 2, heard: 0, closes: null } });
  expect(shown("八点")).not.toBeNull();
  expect(shown("bā diǎn")).toBeNull();
});

test("the second tap of a double tap picks no picture", async () => {
  const { kept } = await open();
  fireEvent.click(button("Picture A"), { detail: 2 });
  expect(kept()?.answers).toEqual({});
});

test("a dialogue matched to a picture is answered from the bank", () => {
  const bank: MockStimulus = {
    ...(testForm.stimuli[0] as MockStimulus),
    stimulusId: "pictures",
    bank: (["A", "B"] as const).map((letter) => ({
      letter,
      image: `${letter}.webp`,
      alt: `Picture of ${letter}.`,
      isSpare: false,
    })),
  };
  const matched = paperOf({
    ...testForm,
    stimuli: [bank],
    items: [
      item("L1", 1, "listen_pic_match", {
        stimulusId: "pictures",
        audio: audio("one.mp4"),
      }),
    ],
  });
  let kept: Session | null = null;
  render(
    <BrowserRouter>
      <Running
        paper={matched}
        initial={begin(matched, "id", "paper")}
        kept={null}
        save={(session) => {
          kept = session;
          return Promise.resolve();
        }}
        onTake={() => {}}
      />
    </BrowserRouter>,
  );
  fireEvent.click(button("Picture B. Picture of B."));
  expect((kept as Session | null)?.answers).toEqual({
    [matched.form.items[0]?.itemId ?? ""]: "B",
  });
});
