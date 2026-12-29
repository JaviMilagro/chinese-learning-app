// A session from Trace to the summary: docs/writing.md §5. The writing box is a
// stand-in that draws on command; HanziWriterBox.test.tsx draws with the real one.

import { act, cleanup, fireEvent, screen } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import * as audio from "../../lib/audio";
import { fingerTap } from "../../lib/test-touch";
import type { WriterEvents, WriterMode } from "../../ui/useHanziWriter";
import { cards } from "./cards";
import { open, shell, store } from "./testing";

interface Box {
  events: WriterEvents;
  char: string;
  mode: WriterMode | "";
  state: "loading" | "ready" | "failed";
  animate: () => void;
  restart: () => void;
  reveal: () => void;
}
const box = vi.hoisted((): Box => ({
  events: {},
  char: "",
  mode: "",
  state: "ready",
  animate: vi.fn(),
  restart: vi.fn(),
  reveal: vi.fn(),
}));
vi.mock("../../ui/useHanziWriter", () => ({
  useHanziWriter: (
    char: string,
    { mode, ...events }: { mode: WriterMode } & WriterEvents,
  ) => {
    Object.assign(box, { char, mode, events });
    return {
      target: () => undefined,
      state: box.state,
      strokes: box.state === "ready" ? ["M 0 0", "M 1 1", "M 2 2"] : undefined,
      animate: box.animate,
      restart: box.restart,
      reveal: box.reveal,
    };
  },
}));

beforeEach(() => {
  box.state = "ready";
  vi.clearAllMocks();
});

const button = (name: string | RegExp) => screen.getByRole("button", { name });
const click = (name: string | RegExp) => {
  fireEvent.click(button(name));
};
const query = () => new URLSearchParams(window.location.search);
const status = () => screen.getByRole("status").textContent;
const stored = (char: string) =>
  shell.server.items(shell.me).get(`character ${char}`);

const miss = (times = 1, stroke = 0, hinted = false) => {
  for (let i = 0; i < times; i++)
    act(() => {
      box.events.onMistake?.(stroke, hinted);
    });
};
const right = (stroke = 0) => {
  act(() => {
    box.events.onCorrect?.(stroke);
  });
};
const complete = () => {
  act(() => {
    box.events.onComplete?.();
  });
};

const PAST = "2026-03-02T00:00:00+00:00";
const at = async (chars: string, more = "", level = 2) => {
  await open(level, `/writing/practise?chars=${chars}${more}`);
  await screen.findByRole("heading", { level: 1 });
};
const recall = () => {
  click("Now from memory");
};

test("Trace shows the character, its sound and its strokes", async () => {
  await at("爱八");
  expect(box.mode).toBe("trace");
  expect(screen.getByText("TRACE · HSK 2")).toBeVisible();
  expect(screen.getByText("love, like")).toBeVisible();
  expect(screen.getByRole("img", { name: /3 strokes/ })).toBeVisible();
  expect(button("Listen: 爱 ài")).toBeVisible();
  expect(button(/Slow: 爱/)).toBeVisible();
});

test("a character with no recording has no speaker", async () => {
  await at("爸");
  expect(screen.queryByRole("button", { name: /Listen/ })).toBeNull();
  recall();
  expect(screen.queryByRole("button", { name: /Listen/ })).toBeNull();
});

test("a clean Trace and Recall is Easy, stored when Recall ends", async () => {
  await at("爱八");
  right();
  expect(status()).toBe("Stroke 1 of 3");
  complete();
  expect(status()).toBe("Clean trace! Ready for Recall");
  recall();
  expect(box.mode).toBe("recall");
  expect(button("Next character")).toBeDisabled();
  expect(stored("爱")).toBeUndefined();
  complete();
  expect(status()).toBe("Perfect from memory!");
  expect(screen.getByText("in 4 days")).toBeVisible();
  await expect.poll(() => stored("爱")?.last_rating).toBe("easy");
  expect(stored("爱")?.level).toBe(2);
  click("Next character");
  expect(box.char).toBe("八");
  expect(box.mode).toBe("trace");
  expect(query().get("at")).toBe("1");
});

test.each([
  [
    "a hinted stroke",
    () => {
      miss(2, 0, true);
    },
    "good",
  ],
  [
    "three mistakes",
    () => {
      miss(3);
    },
    "good",
  ],
  [
    "two mistakes",
    () => {
      miss(2);
    },
    "easy",
  ],
  [
    "stroke order after drawing",
    () => {
      right();
      click("Show stroke order");
    },
    "good",
  ],
  [
    "stroke order before drawing",
    () => {
      click("Show stroke order");
    },
    "easy",
  ],
])("Trace with %s", async (_, trace, rating) => {
  await at("爱");
  trace();
  recall();
  complete();
  await expect.poll(() => stored("爱")?.last_rating).toBe(rating);
});

test("Trace counts a stroke's hint once, and Try again forgets nothing", async () => {
  await at("爱");
  miss(1, 0, true);
  click("Try again");
  expect(box.restart).toHaveBeenCalled();
  expect(status()).toBe("Trace the pink strokes in order");
  miss(1, 0, true);
  complete();
  expect(status()).toBe("Done · Trace help recorded (2 mistakes)");
  recall();
  complete();
  click("Finish session");
  expect(screen.getByText("Trace hints").parentElement).toHaveTextContent("1");
});

test("Recall adds mistakes across Start over", async () => {
  await at("爱");
  recall();
  miss(2);
  click("Start over");
  expect(status()).toBe("Try again · total mistakes: 2");
  miss();
  expect(status()).toBe("Not that stroke · mistakes: 3");
  complete();
  expect(status()).toBe("3 mistakes · comes back tomorrow");
  await expect.poll(() => stored("爱")?.last_rating).toBe("hard");
});

test("going back to Trace starts no Recall count again", async () => {
  await at("爱");
  recall();
  miss(5);
  click("Back to Trace");
  recall();
  complete();
  await expect.poll(() => stored("爱")?.last_rating).toBe("again");
});

test("after it is stored, a new try is practice", async () => {
  await at("爱");
  recall();
  miss();
  complete();
  expect(status()).toBe("1 mistake · nice recall");
  click("Start over");
  expect(screen.queryByText(/Next review of/)).toBeNull();
  miss(9);
  click("I don’t remember");
  // What was stored stands.
  expect(status()).toBe("Here it is (爱 · ài). Comes back in 2 days");
  await expect.poll(() => stored("爱")?.last_rating).toBe("good");
});

test("I don't remember shows the character and is Again", async () => {
  await at("爱");
  recall();
  expect(
    screen.getAllByRole("img", { name: "missing character" }),
  ).toHaveLength(1);
  fireEvent.click(button("I don’t remember"), { detail: 2 });
  expect(box.reveal).not.toHaveBeenCalled();
  click("I don’t remember");
  expect(box.reveal).toHaveBeenCalled();
  expect(button("I don’t remember")).toBeDisabled();
  expect(status()).toBe("Here it is (爱 · ài). Comes back tomorrow");
  expect(screen.getByRole("img", { name: "爱" })).toBeVisible();
  await expect.poll(() => stored("爱")?.last_rating).toBe("again");
  click("Start over");
  complete();
  expect(status()).toBe("Good practice · still comes back tomorrow");
});

test("a sentence that prints the answer hides it as a gap too", async () => {
  await at("爸");
  recall();
  expect(
    screen.getAllByRole("img", { name: "missing character" }),
  ).toHaveLength(2);
  complete();
  expect(screen.getAllByRole("img", { name: "爸" })).toHaveLength(2);
});

test.each([
  [2, true],
  [3, false],
])("HSK %i prints pinyin above the whole sentence: %s", async (level, all) => {
  await at("爱", "", level);
  recall();
  expect(screen.queryByText("wǒ de jiā.") !== null).toBe(all);
  expect(screen.getByText("ài")).toBeVisible();
});

test("the meaning hint is closed until asked for", async () => {
  await at("爱");
  recall();
  expect(screen.getByText(/I love my home/)).not.toBeVisible();
  click("Meaning hint");
  expect(screen.getByText(/I love my home/)).toBeVisible();
});

const mastered = (rating: "good" | "hard") => {
  store("爱", PAST, { rating });
  const row = shell.server.items(shell.me).get("character 爱");
  if (row) row.interval_days = 30;
};

test("a mastered character goes straight to Recall", async () => {
  mastered("good");
  await at("爱");
  expect(box.mode).toBe("recall");
  click("Back to Writing");
  expect(window.location.pathname).toBe("/writing");
});

test("one rated Hard is traced again, however long its interval", async () => {
  mastered("hard");
  await at("爱");
  expect(box.mode).toBe("trace");
});

test("the summary lists what each character came to", async () => {
  await at("爱八");
  miss(2, 1, true);
  recall();
  miss(3);
  complete();
  click("Next character");
  recall();
  complete();
  click("Finish session");
  expect(screen.getByRole("heading", { name: "Nice work!" })).toBeVisible();
  expect(screen.getByText("Clean recall").parentElement).toHaveTextContent(
    "1 / 2",
  );
  expect(screen.getByText("Tricky").parentElement).toHaveTextContent("1");
  expect(screen.queryByRole("tablist")).toBeNull();
  // Rated Hard, and its closed row says so; the clean one does not.
  expect(button(/Recall: 3 mistakes/)).toHaveTextContent("In Review mistakes");
  expect(button(/Recall: perfect/)).not.toHaveTextContent("In Review mistakes");
  click(/Trace: 1 auto-hint · Recall: 3 mistakes/);
  expect(
    screen.getByText(
      "Hard — 3 recall mistakes with Trace help, added to Review mistakes",
    ),
  ).toBeVisible();
  click("Practise 1 tricky character");
  expect(query().get("chars")).toBe("爱");
  expect(box.mode).toBe("trace");
});

const summaryReady = () =>
  screen.findByRole("heading", { name: /^(Nice work!|Round complete)$/ });

// A character as the history entry keeps it once rated.
const kept = (rating: string, days = 4) => {
  const due = new Date();
  due.setHours(0, 0, 0, 0);
  due.setDate(due.getDate() + days);
  return {
    trace: null,
    recall: {
      mistakes: 0,
      gaveUp: false,
      stored: rating,
      dueAt: due.toISOString(),
    },
  };
};
// The summary of `chars`, opened on an entry that holds these ratings.
const summed = async (chars: string[], ratings: string[], days?: number) => {
  const done = Object.fromEntries(
    chars.map((char, i) => [char, kept(ratings[i] ?? "good", days)]),
  );
  await open(
    2,
    `/writing/practise?chars=${chars.join("")}&at=${String(chars.length)}`,
    3,
    { usr: { done }, key: "kept", idx: 0 },
  );
  await summaryReady();
};

test("the summary's address without its state leads to Writing", async () => {
  store("爱", PAST);
  await open(2, "/writing/practise?chars=爱&at=1");
  await screen.findByRole("heading", { name: "Quick handwriting" });
});

test("the date shown is counted from when it is due", async () => {
  await summed(["爱"], ["good"], 3);
  expect(screen.getByText("In 3 days")).toBeVisible();
});

test("more than five characters can be filtered to the tricky ones", async () => {
  const chars = cards.slice(0, 6).map((card) => card.char);
  await summed(chars, ["again"]);
  expect(screen.getAllByRole("listitem")).toHaveLength(6);
  fireEvent.click(screen.getByRole("tab", { name: /Tricky/ }));
  expect(screen.getAllByRole("listitem")).toHaveLength(1);
});

test("Finish ends early with what was rated", async () => {
  await at("爱八爸");
  recall();
  complete();
  click("Next character");
  recall();
  click("Finish");
  expect(screen.getByRole("heading", { name: "Nice work!" })).toBeVisible();
  expect(screen.getAllByRole("listitem")).toHaveLength(1);
});

test("no Finish before the first character is written", async () => {
  await at("爱八");
  const finish = () => screen.queryByRole("button", { name: "Finish" });
  recall();
  expect(finish()).toBeNull();
  complete();
  expect(finish()).toBeVisible();
  // It stays for the characters after.
  click("Next character");
  recall();
  expect(finish()).toBeVisible();
});

test("a character given up counts for Finish", async () => {
  await at("爱");
  recall();
  click("I don’t remember");
  click("Finish");
  expect(screen.getByRole("heading", { name: "Round complete" })).toBeVisible();
});

test("a reload goes on where the address says", async () => {
  await at("爱八", "&since=2026-03-01T00:00:00.000Z&at=1");
  expect(box.char).toBe("八");
});

test.each(["", "abc"])(
  "an address with nothing to write leads to the launcher: %s",
  async (chars) => {
    await open(2, `/writing/practise?chars=${chars}`);
    await screen.findByRole("heading", { name: "Quick handwriting" });
  },
);

test("a box that cannot load can be skipped", async () => {
  box.state = "failed";
  await at("爱八");
  click("Skip character");
  expect(box.char).toBe("八");
  expect(stored("爱")).toBeUndefined();
});

test("a second click of a double click does not move on", async () => {
  await at("爱八");
  fireEvent.click(button("Now from memory"), { detail: 2 });
  expect(box.mode).toBe("trace");
  recall();
  complete();
  fireEvent.click(button("Next character"), { detail: 2 });
  fireEvent.click(button("Start over"));
  expect(box.char).toBe("爱");
});

test("a character still being learned is traced, and goes on from its row", async () => {
  store("爱", PAST);
  await at("爱");
  expect(box.mode).toBe("trace");
  recall();
  complete();
  await expect.poll(() => stored("爱")?.interval_days).toBe(7);
});

test("Try again empties the strip", async () => {
  await at("爱");
  right();
  const done = () => document.querySelectorAll('[data-state="done"]');
  expect(done()).toHaveLength(1);
  click("Try again");
  expect(done()).toHaveLength(0);
});

test("a clean session offers no tricky ones, and says a Trace was skipped", async () => {
  mastered("good");
  await at("爱");
  complete();
  click("Finish session");
  expect(screen.queryByRole("button", { name: /Practise/ })).toBeNull();
  expect(screen.getByText(/Trace: skipped/)).toBeVisible();
});

test("a second click of a double click does not practise again", async () => {
  await at("爱");
  recall();
  click("I don’t remember");
  click("Finish session");
  fireEvent.click(button("Practise 1 tricky character"), { detail: 2 });
  expect(screen.getByRole("heading", { name: "Round complete" })).toBeVisible();
});

test.each(["-3", "abc"])("a place that is none is the start: %s", async (n) => {
  await at("爱爱八", `&at=${n}`);
  expect(box.char).toBe("爱");
  // Asked twice, practised once.
  expect(screen.getByText("1 / 2")).toBeVisible();
});

test("each screen starts at its top and takes the last one's place", async () => {
  const scroll = vi.spyOn(window, "scrollTo").mockImplementation(() => {
    // jsdom has no scrolling.
  });
  await at("爱八");
  const entries = history.length;
  recall();
  expect(scroll).toHaveBeenCalledTimes(1);
  complete();
  click("Next character");
  expect(scroll).toHaveBeenCalledTimes(2);
  expect(history.length).toBe(entries);
});

test("the session's clips are fetched ahead", async () => {
  const ahead = vi.spyOn(audio, "prefetchClips").mockResolvedValue();
  await at("爱");
  await vi.waitFor(() => {
    expect(ahead).toHaveBeenCalledWith(["r9/r9_100.mp4", "r9/r9_101.mp4"]);
  });
});

test("a practice try is told by its own mistakes", async () => {
  await at("爱");
  recall();
  complete();
  click("Start over");
  miss(3);
  expect(status()).toBe("Not that stroke · mistakes: 3");
  miss();
  complete();
  expect(status()).toBe("4 mistakes · still comes back in 4 days");
  click("Start over");
  expect(status()).toBe("Write the missing character, no hints");
});

test("a double tap on Back to Trace stays in the session", async () => {
  await at("爱");
  recall();
  fireEvent.click(button("Back to Trace"), { detail: 1 });
  fireEvent.click(button("Back to Writing"), { detail: 2 });
  expect(window.location.pathname).toBe("/writing/practise");
});

test("after I don’t remember the focus is on what comes next", async () => {
  await at("爱八");
  recall();
  click("I don’t remember");
  expect(button("Next character")).toHaveFocus();
});

test("I don’t remember waits for the box", async () => {
  box.state = "loading";
  await at("爱");
  recall();
  expect(button("I don’t remember")).toBeDisabled();
});

test("Finish is in Recall, not in Trace", async () => {
  await at("爱");
  recall();
  complete();
  expect(button("Finish")).toBeVisible();
  click("Back to Trace");
  expect(screen.queryByRole("button", { name: "Finish" })).toBeNull();
});

test("a wrong first stroke has started the drawing", async () => {
  await at("爱");
  miss();
  click("Show stroke order");
  recall();
  complete();
  await expect.poll(() => stored("爱")?.last_rating).toBe("good");
});

test("a stored character keeps its level", async () => {
  store("爱", PAST, { level: 1 });
  await at("爱");
  recall();
  complete();
  await expect.poll(() => stored("爱")?.interval_days).toBe(7);
  expect(stored("爱")?.level).toBe(1);
});

test.each([
  [
    "clean",
    () => undefined,
    () => {
      complete();
    },
    "Trace: 0 mistakes · Recall: perfect",
    ["0 mistakes · 0 auto-hints", "0 mistakes · from memory"],
    "Easy — clean trace and perfect recall · returns in 4 days",
    ["1 / 1", "0"],
    "Nice work!",
  ],
  [
    "a peek at the stroke order",
    () => {
      right();
      click("Show stroke order");
    },
    () => {
      complete();
    },
    "Trace: stroke order peek · Recall: perfect",
    ["0 mistakes · stroke order peek", "0 mistakes · from memory"],
    "Good — clean recall, Trace needed help · returns in 2 days",
    ["1 / 1", "1"],
    "Nice work!",
  ],
  [
    "the answer revealed",
    () => undefined,
    () => {
      click("I don’t remember");
    },
    "Trace: 0 mistakes · Recall: revealed",
    ["0 mistakes · 0 auto-hints", "Tapped “I don’t remember”"],
    "Again — answer revealed, returns tomorrow in Review mistakes",
    ["0 / 1", "0"],
    "Round complete",
  ],
])(
  "the summary's words: %s",
  async (_, trace, end, line, phases, note, [clean, hints], title) => {
    await at("爱");
    trace();
    recall();
    end();
    click("Finish session");
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(title);
    // Only a missed character's closed row says where it is now.
    expect(
      screen.queryByRole("button", { name: /In Review mistakes/ }) !== null,
    ).toBe(title === "Round complete");
    expect(screen.getByText("Clean recall").parentElement).toHaveTextContent(
      clean ?? "",
    );
    expect(screen.getByText("Trace hints").parentElement).toHaveTextContent(
      hints ?? "",
    );
    click(new RegExp(line));
    for (const text of [...phases, note])
      expect(screen.getByText(text)).toBeVisible();
  },
);

test("a Good recall with a mistake is not clean, and not missed", async () => {
  await at("爱");
  recall();
  miss();
  complete();
  click("Finish session");
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
    "Round complete",
  );
  expect(button(/Recall: 1 mistake/)).not.toHaveTextContent(
    "In Review mistakes",
  );
  await expect.poll(() => stored("爱")?.last_rating).toBe("good");
});

test("the summary is headed, and leaves in its own place", async () => {
  await at("爱");
  recall();
  complete();
  click("Finish session");
  expect(screen.getByText("SESSION COMPLETE")).toBeVisible();
  const entries = history.length;
  const [header, foot] = screen.getAllByRole("button", {
    name: "Back to Writing",
  });
  expect(foot).toBeDefined();
  fireEvent.click(header as HTMLElement);
  expect(window.location.pathname).toBe("/writing");
  expect(history.length).toBe(entries);
});

test("the button below the summary leaves in its own place too", async () => {
  await at("爱");
  recall();
  complete();
  click("Finish session");
  const entries = history.length;
  const foot = screen.getAllByRole("button", { name: "Back to Writing" })[1];
  fireEvent.click(foot as HTMLElement);
  expect(window.location.pathname).toBe("/writing");
  expect(history.length).toBe(entries);
});

test("with none tricky the Tricky list says so", async () => {
  await summed(
    cards.slice(0, 6).map((card) => card.char),
    [],
  );
  fireEvent.click(screen.getByRole("tab", { name: /Tricky/ }));
  expect(screen.getByText("No tricky characters this time.")).toBeVisible();
});

test("Trace captions its strip with the count", async () => {
  await at("爱");
  expect(screen.getByText("Stroke order · 3 strokes")).toBeVisible();
});

// The page loaded again: the address and what its history entry holds.
const reload = async () => {
  const state: unknown = history.state;
  const path = window.location.pathname + window.location.search;
  cleanup();
  await open(2, path, 3, state);
  await screen.findByRole("heading", { level: 1 });
};

test("a reload after rating, then writing it again, rates it once", async () => {
  await at("爱八");
  recall();
  complete();
  await expect.poll(() => stored("爱")?.reps).toBe(1);
  await reload();
  recall();
  expect(button("Next character")).toBeEnabled();
  complete();
  expect(status()).toBe("Perfect from memory!");
  expect(screen.getByText("in 4 days")).toBeVisible();
  click("Finish");
  expect(screen.getAllByRole("listitem")).toHaveLength(1);
  expect(stored("爱")).toMatchObject({ reps: 1, interval_days: 4 });
});

test("after a reload the summary is whole", async () => {
  await at("爱");
  miss(2);
  recall();
  miss();
  complete();
  click("Finish session");
  await summaryReady();
  await reload();
  expect(screen.getByText("Clean recall").parentElement).toHaveTextContent(
    "0 / 1",
  );
  click(/Trace: 2 mistakes · Recall: 1 mistake/);
  expect(screen.getByText("1 mistake · completed")).toBeVisible();
});

test("two sessions on one day rate the same character twice", async () => {
  await at("爱");
  recall();
  complete();
  await expect.poll(() => stored("爱")?.reps).toBe(1);
  cleanup();
  await at("爱");
  recall();
  complete();
  await expect.poll(() => stored("爱")?.reps).toBe(2);
});

// Both characters given up, then the summary's button.
const tricky = async () => {
  await at("爱八");
  for (const next of ["Next character", "Finish session"]) {
    recall();
    click("I don’t remember");
    click(next);
  }
  await summaryReady();
  click("Practise 2 tricky characters");
  await screen.findByRole("heading", { name: "Trace the character" });
};

test("practising the tricky ones is a session of its own", async () => {
  await tricky();
  expect(history.state).not.toHaveProperty("usr.done");
  recall();
  expect(button("Next character")).toBeDisabled();
  // Nothing of the session before counts in this one.
  expect(screen.queryByRole("button", { name: "Finish" })).toBeNull();
});

test("finishing it early sums up what it rated alone", async () => {
  await tricky();
  recall();
  complete();
  click("Finish");
  await summaryReady();
  expect(screen.getByText("1 handwriting character · HSK 2")).toBeVisible();
});

test("a finger's second tap on Back does not leave", async () => {
  await at("爱");
  recall();
  fingerTap(button("Back to Trace"), 10_000);
  fingerTap(button("Back to Writing"), 10_150);
  expect(window.location.pathname).toBe("/writing/practise");
});
