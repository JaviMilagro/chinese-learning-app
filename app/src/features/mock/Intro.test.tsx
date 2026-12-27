// Before a mock (docs/test-me.md §6, §10): the start waits for what the paper
// needs.

import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import { MediaError } from "../../lib/media";
import { button } from "../../lib/test-media";
import { Intro } from "./Intro";
import { mediaOf, paperOf } from "./paper";
import { testForm } from "./testPaper";

const download = vi.hoisted(() => vi.fn());
vi.mock("../../lib/media", async (original) => ({
  ...(await original<object>()),
  downloadMedia: download,
}));

const paper = paperOf(testForm);
const begun = vi.fn();
beforeEach(() => {
  download.mockReset();
  begun.mockReset();
});

async function open() {
  render(<Intro paper={paper} onBegin={begun} onBack={() => {}} />);
  await act(async () => {});
}
const said = () => screen.getByRole("status").textContent;
const begin = (clicks = 1) => {
  fireEvent.click(button("Begin Listening"), { detail: clicks });
};

test("it says what is coming, and waits for every file of the paper", async () => {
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
  expect(download.mock.calls[0]?.[0]).toEqual(mediaOf(testForm));
  expect(screen.getByRole("list").textContent).toContain(
    "2 questions, each played 2 times",
  );
  expect(screen.getByRole("list").textContent).toContain(
    "Reading 30 min, Writing 20 min",
  );
  expect(said()).toBe("Downloading the mock: 1 of 4");
  begin();
  expect(begun).not.toHaveBeenCalled();
  await act(async () => {
    finish();
    await Promise.resolve();
  });
  // Not the second tap of what led here.
  begin(2);
  expect(begun).not.toHaveBeenCalled();
  begin();
  expect(begun).toHaveBeenCalledTimes(1);
});

test("a file that did not come is asked for again", async () => {
  download.mockRejectedValueOnce(new MediaError("not-fetched", "gone"));
  download.mockResolvedValue(undefined);
  await open();
  expect(said()).toContain("could not be downloaded");
  await act(async () => {
    fireEvent.click(button("Try again"));
    await Promise.resolve();
  });
  expect(said()).toBe("Turn your sound on.");
});

test("a device that stores nothing may start, and is told to stay online", async () => {
  download.mockRejectedValue(new MediaError("cannot-keep", "no worker"));
  await open();
  expect(said()).toContain("Stay connected");
  begin();
  expect(begun).toHaveBeenCalledTimes(1);
});
