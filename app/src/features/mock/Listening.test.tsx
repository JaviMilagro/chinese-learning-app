// docs/test-me.md §6 and §10, on a small test paper.

import { act, fireEvent, render, screen } from "@testing-library/react";
import { BrowserRouter } from "react-router";
import { beforeEach, expect, test, vi } from "vitest";
import { standInForDialog } from "../../ui/test-dialog";
import type { MockForm } from "../../lib/content-types";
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
  stimuli: [],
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
async function open(more: Partial<Session> = {}) {
  const save = vi.fn<(session: Session | null) => Promise<void>>(() =>
    Promise.resolve(),
  );
  const take = vi.fn();
  const initial = { ...begin(paper, "id", "paper"), ...more };
  const screenOf = (held: unknown) => (
    <BrowserRouter>
      <Running
        paper={paper}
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

test("after the last item Listening is over", async () => {
  const { kept } = await open({
    stage: { at: "listening", step: 1, heard: 0, closes: null },
  });
  await playOut();
  await wait(15);
  expect(screen.getByRole("heading").textContent).toBe("Listening is over");
  expect(kept()?.stage).toEqual({ at: "done" });
  expect(kept()?.answers[SECOND]).toBeUndefined();
});

test("leaving asks first, and drops the mock", async () => {
  const { save } = await open();
  await tap("Leave the mock");
  await tap("Cancel");
  expect(save).not.toHaveBeenCalledWith(null);
  await tap("Leave the mock");
  await wait(1);
  await tap("Leave");
  expect(save).toHaveBeenLastCalledWith(null);
});

test("a tab that another has taken over stops, and writes no more", async () => {
  const { save, take, hold, kept } = await open();
  const mine = kept();
  hold(mine);
  hold({ ...mine, tab: "another" });
  expect(shown("Open in another tab")).not.toBeNull();
  const writes = save.mock.calls.length;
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
