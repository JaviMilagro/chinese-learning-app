// The review of an attempt by itself: docs/listening.md §3, §8.

import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import { button, fakeMedia, tap } from "../../lib/test-media";
import { clipById, clipsOfLevel, markedLines, type Clip } from "./clips";
import { Pattern } from "../../ui/Pattern";
import { Review } from "./Review";

let media: ReturnType<typeof fakeMedia>;
beforeEach(() => {
  media = fakeMedia();
});

const office = clipById("hsk3-dialogue-office") as Clip;
const right = office.questions.map((question) => question.correct);
const leave = vi.fn();
const again = vi.fn();
const onward = vi.fn();

function review(picks: (number | null)[], rated = true, clip = office) {
  render(
    <Review
      clip={clip}
      picks={picks}
      result={{ rated, dueAt: "2099-01-01T00:00:00+00:00" }}
      onLeave={leave}
      onAgain={again}
      onNext={onward}
      next={clipById("hsk3-monologue-train")}
      exam={false}
    />,
  );
}

test("the words missed are marked in the line that holds them", () => {
  review([right[0] ?? 0, 1, right[2] ?? 0]);
  const marked = screen.getByText("忘在会议室里了");
  expect(marked.tagName).toBe("MARK");
  expect(marked.closest("li")).toHaveTextContent("Missed · Q2");
  // The filter says how many lines were missed, and nothing else does.
  expect(button("Missed (1)")).toBeInTheDocument();
  expect(screen.queryByText(/phrases? missed/)).toBeNull();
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

test("the Dock of the review is told that the lines are long", () => {
  review(right);
  expect(button("Listen again").closest("[data-long]")).not.toBeNull();
});

test("the two ways on, and what comes next", () => {
  review(right);
  expect(button("Next clip").closest("[data-long]")).toHaveTextContent(
    /^Next: The train to Shanghai · \d:\d\dListen againNext clip$/,
  );
  button("Next clip").click();
  button("Listen again").click();
  expect(onward).toHaveBeenCalledOnce();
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

// All right but those numbered, which are picked wrong.
const missing = (...numbers: number[]) =>
  right.map((pick, i) => (numbers.includes(i + 1) ? (pick + 1) % 3 : pick));
const heading = () => screen.getByRole("heading", { level: 1 }).textContent;
const lines = () => screen.getAllByRole("listitem");

test("with nothing missed there is no filter", () => {
  review(right);
  expect(screen.queryByRole("group", { name: "Lines shown" })).toBeNull();
});

test("the filter leaves the missed lines, and brings the rest back", async () => {
  review(missing(2));
  await tap("Missed (1)");
  expect(lines()).toHaveLength(1);
  expect(lines()[0]).toHaveTextContent("Missed · Q2");
  await tap(`All (${String(office.lines.length)})`);
  expect(lines()).toHaveLength(office.lines.length);
});

test("English waits behind its button", async () => {
  review(right);
  const english = String(office.lines[0]?.english);
  expect(screen.queryByText(english)).toBeNull();
  expect(button("English")).toHaveAttribute("aria-expanded", "false");
  await tap("English");
  expect(screen.getByText(english)).toBeInTheDocument();
  expect(button("English")).toHaveAttribute("aria-expanded", "true");
});

test.each([
  ["all", [], "Perfect listening!"],
  ["two of three", [1], "Good listening!"],
  ["one of three", [1, 2], "Listening review"],
])("the heading with %s right", (_, missed, title) => {
  review(missing(...missed));
  expect(heading()).toBe(title);
});

test("half right is still good", () => {
  review(missing(1).slice(0, 2), true, {
    ...office,
    questions: office.questions.slice(0, 2),
  });
  expect(heading()).toBe("Good listening!");
});

test.each([
  [true, [1], /^Added to review · due in \d+ days$/],
  [true, [], /^Scheduled for review · due in \d+ days$/],
  [false, [1], /^Practice only · due again in \d+ days$/],
  [false, [], /^Practice only · next review in \d+ days$/],
])("when the clip is due, rated %s with %j missed", (rated, missed, line) => {
  review(missing(...missed), rated);
  expect(screen.getByText(line)).toBeInTheDocument();
});

test("a replay marks its line, and a second tap stops it", async () => {
  review(right);
  await tap("Replay line 2");
  expect(status()).toBe("Playing… · Line 2");
  expect(lines()[1]).toHaveAttribute("aria-current", "true");
  expect(lines()[0]).toHaveAttribute("aria-current", "false");
  // The second click of a double tap stops nothing.
  fireEvent.click(button("Stop replaying line 2"), { detail: 2 });
  expect(media.paused).toBe(false);
  await tap("Stop replaying line 2");
  expect(media.paused).toBe(true);
  expect(status()).toBe("Tap speaker to replay");
});

test("a refused replay says so", async () => {
  media.play.mockRejectedValueOnce(new DOMException("", "NotAllowedError"));
  review(right);
  await tap("Replay line 2");
  expect(status()).toBe("Could not play · tap the speaker to try again");
});

test("a miss is explained in its line, marked, without the answer", () => {
  review(missing(2));
  const [, second, third] = lines();
  expect(second).toHaveAttribute("data-marked", "true");
  expect(third).not.toHaveAttribute("data-marked");
  const question = office.questions[1];
  expect(second).toHaveTextContent(String(question?.grammarSummary));
  expect(second).toHaveTextContent(String(question?.explanation));
  expect(second).not.toHaveTextContent("The answer is");
});

test("the Chinese and pinyin of a pattern are marked for a screen reader", () => {
  review(missing(2));
  const why = screen.getByText("Missed · Q2").parentElement;
  const read = (lang: string) =>
    [...(why?.querySelectorAll(`[lang="${lang}"]`) ?? [])]
      .map((part) => part.textContent)
      .join("");
  expect(read("zh-CN")).toBe("把……放在……");
  expect(read("zh-Latn")).toBe("(bǎ … fàng zài …)");
});

test("Back leaves the review", async () => {
  review(right);
  await tap("Back to Listening");
  expect(leave).toHaveBeenCalled();
});

const question = (id: string) => {
  const found = [1, 2, 3]
    .flatMap(clipsOfLevel)
    .flatMap((clip) => clip.questions.map((q) => ({ clip, q })))
    .find(({ q }) => q.id === id);
  if (!found) throw new Error("no question");
  return found;
};

test.each([
  // Several lines and no quote: all of them.
  ["hsk3-dialogue-cafe/q1", [3, 4]],
  ["hsk1-rest/q3", [1, 2]],
  // A quote, capitals or not, picks its line.
  ["hsk3-dialogue-office/q2", [2]],
])("what %s marks", (id, expected) => {
  const { clip, q } = question(id);
  expect(markedLines(clip, q)).toEqual(expected);
});

test("a quote in a later line marks that line", () => {
  const { clip, q } = question("hsk3-dialogue-office/q2");
  expect(markedLines(clip, { ...q, evidenceLineIds: [1, 2] })).toEqual([2]);
});

test("every question marks lines it rests on, where its words are", () => {
  for (const clip of [1, 2, 3].flatMap(clipsOfLevel))
    for (const q of clip.questions) {
      const marked = markedLines(clip, q);
      expect(marked, q.id).not.toHaveLength(0);
      expect(q.evidenceLineIds, q.id).toEqual(expect.arrayContaining(marked));
      if (!q.evidenceQuotePy) continue;
      expect(marked, q.id).toHaveLength(1);
      expect(
        clip.lines.find((line) => line.id === marked[0])?.pinyin.toLowerCase(),
        q.id,
      ).toContain(q.evidenceQuotePy.toLowerCase().replace(/[.!?]$/, ""));
    }
});

test("a quote is found where its line begins with a capital", () => {
  const { clip, q } = question("hsk3-dialogue-office/q2");
  const capital = { ...q, evidenceQuotePy: "shì bu shì" };
  expect(markedLines(clip, capital)).toEqual([2]);
});

test("a slot of a pattern is not read as pinyin", () => {
  render(<Pattern text="在 + place (zài + place)" />, {
    container: document.body.appendChild(document.createElement("p")),
  });
  const latin = [...document.querySelectorAll('[lang="zh-Latn"]')];
  expect(latin.map((part) => part.textContent).join("")).toBe("(zài + ");
});

test("a quote's closing full stop is not looked for", () => {
  const { clip, q } = question("hsk3-dialogue-office/q2");
  const closed = { ...q, evidenceQuotePy: "wàng zài huìyìshì lǐ le." };
  expect(markedLines(clip, closed)).toEqual([2]);
});
