// Before a mock (docs/test-me.md §6, §10): the start waits for what the paper
// needs.

import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { MockForm } from "../../lib/content-types";
import { MediaError } from "../../lib/media";
import { button } from "../../lib/test-media";
import { Intro } from "./Intro";
import { mediaOf, paperOf } from "./paper";
import { audio, item, testForm } from "./testPaper";

const download = vi.hoisted(() => vi.fn());
vi.mock("../../lib/media", async (original) => ({
  ...(await original<object>()),
  downloadMedia: download,
}));

// A paper of two Listening items and one of each later section, so that no
// count can be taken for another.
function paperAt(level: MockForm["level"], length: "full" | "mini") {
  const heard = [1, 2].map((number) =>
    item("L1", number, "listen_pic_choice", { audio: audio("one.mp4") }),
  );
  const later = [item("R1", 3, "read_star_mcq")];
  if (level > 1) later.push(item("W1", 4, "write_char_pinyin"));
  return paperOf({
    ...testForm,
    level,
    length,
    stimuli: [],
    items: [...heard, ...later],
  });
}
const paper = paperAt(3, "full");
const begun = vi.fn();
afterEach(() => {
  vi.unstubAllGlobals();
});
beforeEach(() => {
  download.mockReset();
  begun.mockReset();
});

async function open(on = paper) {
  render(<Intro paper={on} onBegin={begun} onBack={() => {}} />);
  await act(async () => {});
}
const said = () => screen.getByRole("status").textContent;
const click = async (name: string, clicks = 1) => {
  await act(async () => {
    fireEvent.click(button(name), { detail: clicks });
    await Promise.resolve();
  });
};

const PLAYS =
  "questions. Each recording plays twice, by itself. No going back.";
const heard = (minutes: number) =>
  `Listening, about ${String(minutes)} min: 2 ${PLAYS}`;
const pause = (minutes: number) =>
  `Pause, ${String(minutes)} min: you may skip it.`;
const read = (minutes: number) =>
  `Reading, ${String(minutes)} min: questions in any order, until the time is up.`;
const write = (minutes: number) => `Writing, ${String(minutes)} min: the same.`;
const all = "Pinyin is shown over Chinese.";
const gap = "Pinyin is shown only over a gap.";

test.each([
  [
    1,
    "full",
    "3 questions, about 35 min",
    [heard(12), pause(3), read(20), all],
  ],
  [1, "mini", "3 questions, about 10 min", [heard(4), read(6), all]],
  [
    2,
    "full",
    "4 questions, about 55 min",
    [heard(17), pause(3), read(25), write(10), all],
  ],
  [2, "mini", "4 questions, about 15 min", [heard(5), read(7), write(3), all]],
  [
    3,
    "full",
    "4 questions, about 78 min",
    [heard(23), pause(5), read(30), write(20), gap],
  ],
  [3, "mini", "4 questions, about 20 min", [heard(6), read(8), write(6), gap]],
] as const)(
  "HSK %i %s is told as it goes",
  async (level, length, head, rows) => {
    download.mockResolvedValue(undefined);
    await open(paperAt(level, length));
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      length === "full" ? "Full mock" : "Mini mock",
    );
    expect(screen.getByRole("heading", { level: 2 }).textContent).toBe(head);
    expect(
      screen.getAllByRole("listitem").map((one) => one.textContent),
    ).toEqual(rows);
    // The name and minutes of each row are what stands out.
    expect(
      [...document.querySelectorAll("li strong")].map((one) => one.textContent),
    ).toEqual(rows.slice(0, -1).map((row) => row.split(":")[0]));
  },
);

test("a recording played once is said to be", async () => {
  download.mockResolvedValue(undefined);
  await open(paperAt(4, "full"));
  expect(screen.getByRole("list").textContent).toContain("plays once,");
});

test("it waits for every file, and reads out the start and the end", async () => {
  let finish = () => {};
  download.mockImplementation(
    (_, onProgress: (done: number, total: number) => void) => {
      onProgress(1, 4);
      return new Promise<void>((done) => {
        finish = done;
      });
    },
  );
  await open();
  expect(download.mock.calls[0]?.[0]).toEqual(mediaOf(paper.form));
  expect(said()).toBe("Downloading the mock…");
  expect(screen.getByText("1 of 4")).not.toBeNull();
  expect(button("Begin Listening").getAttribute("aria-disabled")).toBe("true");
  await click("Begin Listening");
  expect(begun).not.toHaveBeenCalled();
  await act(async () => {
    finish();
    await Promise.resolve();
  });
  expect(said()).toBe(
    "Ready. You can take it without a connection. Turn your sound on.",
  );
  // Not the second tap of what led here.
  await click("Begin Listening", 2);
  expect(begun).not.toHaveBeenCalled();
  await click("Begin Listening");
  expect(begun).toHaveBeenCalledTimes(1);
});

test("a file that did not come is asked for again", async () => {
  download.mockRejectedValueOnce(new MediaError("not-fetched", "gone"));
  download.mockResolvedValue(undefined);
  await open();
  expect(said()).toBe(
    "The mock could not be downloaded. Try again, or come back later.",
  );
  expect(screen.queryByRole("button", { name: /Begin/ })).toBeNull();
  await click("Try again");
  expect(said()).toBe(
    "Ready. You can take it without a connection. Turn your sound on.",
  );
});

test("where nothing is saved yet, the whole download can be tried again", async () => {
  download.mockRejectedValueOnce(new MediaError("cannot-keep", "no worker"));
  download.mockResolvedValue(undefined);
  await open();
  expect(said()).toContain("not saved on this device yet. Stay connected");
  await click("Try again");
  expect(download).toHaveBeenCalledTimes(2);
  expect(said()).toBe(
    "Ready. You can take it without a connection. Turn your sound on.",
  );
});

// What the browser says of its service worker.
function worker(controller: object | null, active: object | null) {
  vi.stubGlobal("navigator", {
    serviceWorker: {
      controller,
      getRegistration: () => Promise.resolve({ active }),
    },
  });
}

test.each([
  ["no worker holds the page that one is active for", null, {}, 1, 1],
  ["a worker holds the page", {}, {}, 0, 2],
  ["no worker is active yet", null, null, 0, 2],
])("trying again where %s", async (_, controller, active, reloads, asked) => {
  const reload = vi.fn();
  vi.stubGlobal("location", { reload });
  worker(controller, active);
  download.mockRejectedValue(new MediaError("cannot-keep", "no worker"));
  await open();
  await click("Try again");
  expect(reload).toHaveBeenCalledTimes(reloads);
  expect(download).toHaveBeenCalledTimes(asked);
});

test("where nothing is saved, the learner may begin without", async () => {
  download.mockRejectedValue(new MediaError("cannot-keep", "no worker"));
  await open();
  await click("Begin without saving", 2);
  expect(begun).not.toHaveBeenCalled();
  await click("Begin without saving");
  expect(begun).toHaveBeenCalledTimes(1);
});

test("on a computer there is no pause, and characters are typed", async () => {
  download.mockResolvedValue(undefined);
  await open(paperAt(2, "full"));
  expect(screen.getByText("Characters are drawn by hand.")).not.toBeNull();
  await click("Computer");
  expect(screen.getByRole("heading", { level: 2 }).textContent).toBe(
    "4 questions, about 52 min",
  );
  expect(screen.getByRole("list").textContent).not.toContain("Pause");
  expect(
    screen.getByText("Characters are typed by their pinyin."),
  ).not.toBeNull();
  await click("Begin Listening");
  expect(begun).toHaveBeenCalledWith("computer");
});

test("any Writing section has the choice of how, not only characters", async () => {
  download.mockResolvedValue(undefined);
  await open(
    paperOf({
      ...paper.form,
      items: paper.form.items.map((one) =>
        one.section === "writing"
          ? { ...one, type: "write_photo_sentence" as const }
          : one,
      ),
    }),
  );
  expect(button("Computer")).not.toBeNull();
});

test.each(["full", "mini"] as const)(
  "without Writing no choice of how is asked: HSK 1 %s",
  async (length) => {
    download.mockResolvedValue(undefined);
    await open(paperAt(1, length));
    expect(screen.queryByRole("button", { name: "Computer" })).toBeNull();
    await click("Begin Listening");
    expect(begun).toHaveBeenCalledWith("paper");
  },
);

test("with no connection a failed download says that one is needed", async () => {
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
  download.mockRejectedValueOnce(new MediaError("not-fetched", "offline"));
  await open();
  expect(said()).toContain("You need a connection to download this mock.");
});
