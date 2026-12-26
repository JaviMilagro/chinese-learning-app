// The review of an attempt by itself: docs/listening.md §3, §8.

import { act, render, screen } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import { button, fakeMedia, tap } from "../../lib/test-media";
import { clipById, type Clip } from "./clips";
import { Review } from "./Review";

let media: ReturnType<typeof fakeMedia>;
beforeEach(() => {
  media = fakeMedia();
});

const office = clipById("hsk3-dialogue-office") as Clip;
const right = office.questions.map((question) => question.correct);
const leave = vi.fn();
const again = vi.fn();

function review(picks: (number | null)[], rated = true) {
  render(
    <Review
      clip={office}
      picks={picks}
      result={{ rated, dueAt: "2099-01-01T00:00:00+00:00" }}
      onLeave={leave}
      onAgain={again}
    />,
  );
}

test("the words missed are marked in the line that holds them", () => {
  review([right[0] ?? 0, 1, right[2] ?? 0]);
  const marked = screen.getByText("忘在会议室里了");
  expect(marked.tagName).toBe("MARK");
  expect(marked.closest("li")).toHaveTextContent("Missed · Q2");
  expect(screen.getByText("1 phrase missed")).toBeInTheDocument();
});

test("a skipped question stands with its right answer", () => {
  review([null, right[1] ?? 0, right[2] ?? 0]);
  expect(screen.getByText("Skipped · Q1").parentElement).toHaveTextContent(
    "The answer is B, 雨伞.",
  );
});

test("practice names the next review and no rating", () => {
  review(right, false);
  expect(screen.getByText(/^Practice only · next review in \d+ days$/));
});

test("a line that cannot be played says so", async () => {
  vi.spyOn(HTMLMediaElement.prototype, "play").mockRejectedValue(
    new DOMException("gone", "NotSupportedError"),
  );
  review(right);
  await tap("Replay line 2");
  expect(
    screen.getByText("Could not play · tap the speaker to try again"),
  ).toBeInTheDocument();
  expect(media.played).toEqual([]);
});

test("the two ways on", () => {
  review(right);
  button("All clips").click();
  button("Listen again").click();
  expect(leave).toHaveBeenCalledOnce();
  expect(again).toHaveBeenCalledOnce();
});

const status = () => screen.getByRole("status").textContent;

test("a replay pauses in the background", async () => {
  review(right);
  await tap("Replay line 2");
  vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
  act(() => {
    document.dispatchEvent(new Event("visibilitychange"));
  });
  expect(media.paused).toBe(true);
});

test("a replay says when it waits, and when its file breaks", async () => {
  review(right);
  await tap("Replay line 2");
  media.emit("waiting", () => undefined);
  expect(status()).toBe("Loading…");
  media.fail();
  expect(status()).toBe("Could not play · tap the speaker to try again");
});
