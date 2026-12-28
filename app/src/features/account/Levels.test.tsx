// Change level and the next level's words: docs/account.md §3.5, §3.6 and §4.

import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { BrowserRouter, useRoutes } from "react-router";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { signIn } from "../../data/fake-supabase";
import { setLevel } from "../../data/functions";
import { currentLearner } from "../../data/learner";
import { onboarded, setUpShell } from "../../data/test-shell";
import { Unsaved } from "../../lib/unsaved";
import { standInForDialog } from "../../ui/test-dialog";
import { profileRoutes } from "./profileRoutes";
import { button, click, connection } from "./testing";

const lists = vi.hoisted(() => ({ gone: false, asked: 0 }));
vi.mock("../../lib/words", async (actual) => {
  const words = await actual<typeof import("../../lib/words")>();
  return {
    ...words,
    previewWords: (level: number) => {
      lists.asked += 1;
      return lists.gone
        ? Promise.reject(new Error("gone"))
        : words.previewWords(level);
    },
  };
});

// A list of a thousand takes more than the second a wait has by itself.
const LONG = { timeout: 15_000 };

const shell = setUpShell("levels");
standInForDialog();
beforeEach(() => {
  lists.gone = false;
  lists.asked = 0;
  vi.spyOn(console, "error");
});
afterEach(() => {
  expect(console.error).not.toHaveBeenCalled();
});

const Screens = () => useRoutes(profileRoutes);

async function open(path: string, level = 1, highest = level) {
  shell.server.profiles.set(shell.me, {
    ...onboarded(),
    hsk_level: level,
    highest_unlocked_level: highest,
  });
  history.replaceState(null, "", path);
  await signIn(shell.client, shell.me);
  render(
    <BrowserRouter>
      <Screens />
    </BrowserRouter>,
  );
}

const picker = async (level: number, highest = level) => {
  await open("/profile/levels", level, highest);
  await screen.findByRole("list", { name: "HSK 3.0 levels" });
};
const row = (label: string) => button(new RegExp(`^${label} [\\d,]+ words`));
const press = (label: string) => {
  fireEvent.click(row(label));
};
const sheet = (name: string) => within(screen.getByRole("dialog", { name }));
const stored = () => shell.server.profiles.get(shell.me)?.hsk_level;

// A word of `level`, saved from Talk To Me or only studied.
function keep(
  key: string,
  level: number,
  source: "saved_from_talk" | "level",
  at = 3,
) {
  const saved = source !== "level";
  shell.server.items(shell.me).set(`word ${key}`, {
    kind: "word",
    item_key: key,
    level,
    source,
    saved_at: saved ? "2026-03-01T00:00:00+00:00" : null,
    saved_at_level: saved ? at : null,
    snapshot: null,
    started_at: null,
    reps: 0,
    interval_days: 0,
    ease: 2.5,
    lapses: 0,
    last_rating: null,
    last_reviewed_at: null,
    due_at: null,
  });
}

test("every level says where it stands", async () => {
  await picker(1, 2);
  expect(document.title).toBe("Your HSK level · Learn Chinese");
  expect(row("HSK 1")).toHaveTextContent(
    "HSK 1 300 words Practise HSK 1 and below Current",
  );
  expect(row("HSK 1")).toHaveAttribute("aria-current", "true");
  expect(row("HSK 2")).toHaveTextContent("Unlocked · tap to switch Open");
  expect(row("HSK 3")).toHaveTextContent(
    "Score 180 / 300 on the HSK 2 mock to unlock HSK 3 Locked",
  );
  // The first level without lessons says so once, and is not "Locked".
  expect(row("HSK 4")).toHaveTextContent(/Coming later$/);
  expect(row("HSK 4")).not.toHaveTextContent("Locked");
  // Those above it are one line, which is no button.
  const lines = screen.getAllByRole("listitem");
  expect(lines).toHaveLength(5);
  expect(lines[4]).toHaveTextContent(/^HSK 5 and above · Coming later$/);
  expect(within(lines[4] as HTMLElement).queryByRole("button")).toBeNull();
  press("HSK 1");
  expect(screen.queryByRole("dialog")).toBeNull();
});

test("moving down is asked once, and can be called off", async () => {
  await picker(3);
  press("HSK 1");
  const asked = sheet("Move down to HSK 1?");
  expect(asked.getByText(/keeps your HSK 3 unlock/)).toBeInTheDocument();
  fireEvent.click(asked.getByRole("button", { name: "Keep HSK 3" }));
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(stored()).toBe(3);

  press("HSK 1");
  click("Switch to HSK 1");
  expect(screen.queryByRole("dialog")).toBeNull();
  await vi.waitFor(() => {
    expect(row("HSK 1")).toHaveTextContent("Current");
  });
  expect(
    screen.getByText("Switched to HSK 1 · Ready to practise"),
  ).toBeInTheDocument();
  await vi.waitFor(() => {
    expect(stored()).toBe(1);
  });
});

test("an unlocked level above is switched back to", async () => {
  await picker(1, 3);
  press("HSK 3");
  const asked = sheet("Switch back to HSK 3?");
  expect(asked.getByText(/unlocked up to HSK 3/)).toBeInTheDocument();
});

test("with no connection the switch shows at once and is sent later", async () => {
  await picker(2);
  shell.server.state.down = true;
  connection(false);
  press("HSK 1");
  click("Switch to HSK 1");
  await vi.waitFor(() => {
    expect(row("HSK 1")).toHaveTextContent("Current");
  });
  expect(stored()).toBe(2);
  shell.server.state.down = false;
  connection(true);
  await vi.waitFor(() => {
    expect(stored()).toBe(1);
  });
});

test("a switch that cannot be kept says so", async () => {
  await picker(2);
  const { outbox } = await currentLearner();
  vi.spyOn(outbox, "addOrSend").mockRejectedValueOnce(new Error("broken"));
  press("HSK 1");
  click("Switch to HSK 1");
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "That did not work",
  );
  expect(row("HSK 2")).toHaveTextContent("Current");
});

// The app says that one over the screen (App.tsx).
test("a switch that could not be saved anywhere is not said twice", async () => {
  await picker(2);
  const { outbox } = await currentLearner();
  vi.spyOn(outbox, "addOrSend").mockRejectedValueOnce(new Unsaved());
  press("HSK 1");
  await act(async () => {
    click("Switch to HSK 1");
    await Promise.resolve();
  });
  await act(async () => {
    await currentLearner();
  });
  expect(screen.queryByRole("alert")).toBeNull();
  expect(row("HSK 2")).toHaveTextContent("Current");
});

test("the next locked level gives its rule and its words", async () => {
  await picker(1);
  press("HSK 2");
  const locked = sheet("HSK 2 is locked");
  expect(
    locked.getByText(
      "Score 120 / 200 on the HSK 1 mock to unlock HSK 2, or preview its words first.",
    ),
  ).toBeInTheDocument();
  fireEvent.click(locked.getByRole("link", { name: "Preview HSK 2" }));
  await screen.findByRole("heading", { name: "Preview HSK 2" });
  expect(location.pathname).toBe("/profile/preview");
});

test("a level further up says which one opens it", async () => {
  await picker(1);
  press("HSK 3");
  const locked = sheet("HSK 3 is locked");
  expect(locked.getByText("Unlocks after HSK 2.")).toBeInTheDocument();
  expect(locked.queryByRole("link")).toBeNull();
});

test("above the content only the next level has a preview", async () => {
  await picker(3);
  press("HSK 4");
  expect(sheet("HSK 4 is coming later").getByRole("link")).toHaveTextContent(
    "Preview HSK 4",
  );
});

test("a level without lessons that is not the next has no preview", async () => {
  await picker(2);
  press("HSK 4");
  expect(sheet("HSK 4 is coming later").queryByRole("link")).toBeNull();
});

test("the preview lists the next level, and marks the saved words", async () => {
  await act(async () => {
    keep("辣|là", 4, "saved_from_talk");
    keep("经验|jīngyàn", 4, "level");
    keep("为|wéi", 4, "saved_from_talk");
    await open("/profile/preview", 3);
  });
  await screen.findByText("Read-only · 996 new words · saved words stay open");
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
    "Preview HSK 4",
  );
  expect(screen.getByText("Coming later")).toBeInTheDocument();
  await vi.waitFor(() => {
    expect(
      screen
        .getAllByRole("link", { name: /Saved · open/ })
        .map((link) => link.getAttribute("aria-label"))
        .toSorted(),
    ).toEqual(["Saved · open 为", "Saved · open 辣"].toSorted());
  }, LONG);
  expect(screen.getByRole("link", { name: "Saved · open 辣" })).toHaveAttribute(
    "href",
    "/vocabulary?tab=saved",
  );
});

test("the preview is filtered by pinyin without tones, or by English", async () => {
  await open("/profile/preview", 3);
  const field = await screen.findByLabelText("Filter HSK 4 words");
  const filter = (value: string) => {
    fireEvent.change(field, { target: { value } });
  };
  filter("jingyan");
  await vi.waitFor(() => {
    expect(screen.getByRole("status")).toHaveTextContent("1 of 996 shown");
  });
  expect(screen.getByRole("listitem")).toHaveTextContent("经验");
  // Spaces are nothing typed.
  filter("  ");
  await vi.waitFor(() => {
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });
  filter("jingyan");
  await vi.waitFor(() => {
    expect(screen.getByRole("status")).not.toBeEmptyDOMElement();
  });
  // Nothing typed: nothing to count.
  filter("");
  await vi.waitFor(() => {
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });
});

test("the preview follows the unlocked level, not the current one", async () => {
  await open("/profile/preview", 1, 2);
  await screen.findByRole("heading", { name: "Preview HSK 3" });
  expect(
    screen.getByText("Score 180 / 300 on the HSK 2 mock to unlock HSK 3"),
  ).toBeInTheDocument();
});

test("a list that cannot be loaded says why", async () => {
  lists.gone = true;
  await open("/profile/preview", 3);
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "The words could not be loaded.",
  );
});

// In the built app a list asked for with no connection calls the whole app out
// of date (e2e/offline.spec.ts).
test("with no connection a list is not asked for until there is one", async () => {
  connection(false);
  await open("/profile/preview", 3);
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "This list needs a connection.",
  );
  expect(lists.asked).toBe(0);
  connection(true);
  await screen.findByRole("list", { name: "HSK 4 words" }, LONG);
  expect(screen.getByRole("status")).toBeEmptyDOMElement();
  // Once read it stays.
  connection(false);
  expect(screen.getByRole("list", { name: "HSK 4 words" })).toBeInTheDocument();
});

// The app ships the words of the levels with content.
test("a level with content is previewed with no connection", async () => {
  connection(false);
  await open("/profile/preview", 1);
  await screen.findByRole("list", { name: "HSK 2 words" });
  expect(screen.queryByRole("alert")).toBeNull();
});

// A later sense of a word has its level after the key.
test("a saved later sense is marked on its own row", async () => {
  await act(async () => {
    keep("站|zhàn@3", 3, "saved_from_talk", 2);
    await open("/profile/preview", 2);
  });
  const mark = await screen.findByRole(
    "link",
    { name: "Saved · open 站" },
    LONG,
  );
  expect(mark.closest("li")).toHaveTextContent("zhàn");
});

// docs/account.md §4: Vocabulary lists what was saved at this level or below.
test("a word saved at a higher level says so and leads nowhere", async () => {
  await act(async () => {
    keep("辣|là", 4, "saved_from_talk", 3);
    await open("/profile/preview", 1, 3);
  });
  expect(
    await screen.findByText("Saved at HSK 3", {}, LONG),
  ).toBeInTheDocument();
  expect(screen.queryByRole("link", { name: /Saved/ })).toBeNull();
});

test("a long list comes whole, the best matches first", async () => {
  await open("/profile/preview", 3);
  await vi.waitFor(() => {
    expect(screen.getAllByRole("listitem")).toHaveLength(996);
  }, LONG);
  fireEvent.change(screen.getByLabelText("Filter HSK 4 words"), {
    target: { value: "shi" },
  });
  await vi.waitFor(() => {
    expect(screen.getAllByRole("listitem")[0]).toHaveTextContent("使");
  }, LONG);
});

test("a filter that finds nothing can be cleared", async () => {
  await open("/profile/preview", 3);
  const field = await screen.findByLabelText("Filter HSK 4 words");
  fireEvent.change(field, { target: { value: "qqqq" } });
  await screen.findByRole("heading", { name: "No matching HSK 4 words" });
  click("Clear filter");
  expect(field).toHaveValue("");
  expect(document.activeElement).toBe(field);
});

// 为 has "to take sth as": shown written out, and found either way.
test.each(["to take something as", "to take sth as"])(
  "search finds a word by %s",
  async (typed) => {
    await open("/profile/preview", 3);
    const field = await screen.findByLabelText("Filter HSK 4 words", {}, LONG);
    fireEvent.change(field, { target: { value: typed } });
    const row = await vi.waitFor(() => {
      const [found, ...rest] = screen.getAllByRole("listitem");
      expect(rest).toHaveLength(0);
      return found;
    }, LONG);
    expect(row).toHaveTextContent("为");
    expect(row).toHaveTextContent("to take something as");
    expect(row).not.toHaveTextContent("sth");
  },
);

test("the preview's Back leads to the profile", async () => {
  await open("/profile/preview", 3);
  await screen.findByRole("heading", { name: "Preview HSK 4" });
  click("Back");
  await screen.findByRole("link", { name: "Change level" });
});

// HSK 4 is still the next level that cannot be studied.
test("unlocked beyond the lessons, the preview is still HSK 4", async () => {
  await open("/profile/preview", 3, 7);
  await screen.findByRole("heading", { name: "Preview HSK 4" });
});

test("the profile leads to the preview and to the levels", async () => {
  await open("/profile", 2);
  expect(
    await screen.findByRole("link", { name: "Preview HSK 3" }),
  ).toHaveAttribute("href", "/profile/preview");
  fireEvent.click(screen.getByRole("link", { name: "Change level" }));
  await screen.findByRole("list", { name: "HSK 3.0 levels" });
  click("Back");
  await screen.findByRole("link", { name: "Change level" });
});

test("a kept pass is said on HSK 4, which still shows its words", async () => {
  await picker(3, 4);
  expect(row("HSK 4")).toHaveTextContent("Coming later · your pass is kept");
  fireEvent.click(row("HSK 4"));
  expect(
    screen.getByRole("link", { name: "Preview HSK 4" }),
  ).toBeInTheDocument();
});

test("the header leaves the level to its row, and only the others open something", async () => {
  await picker(2);
  expect(
    screen.getByRole("heading", { name: "Your HSK level" }).closest("header"),
  ).not.toHaveTextContent("HSK 2");
  expect(row("HSK 1")).toHaveAttribute("aria-haspopup", "dialog");
  expect(row("HSK 2")).not.toHaveAttribute("aria-haspopup");
});

test("what was said about a switch goes with the next press", async () => {
  await picker(2);
  const { outbox } = await currentLearner();
  const add = vi
    .spyOn(outbox, "addOrSend")
    .mockRejectedValueOnce(new Error("broken"));
  press("HSK 1");
  click("Switch to HSK 1");
  await screen.findByRole("alert");
  // A press on any row.
  press("HSK 2");
  expect(screen.queryByRole("alert")).toBeNull();

  press("HSK 1");
  click("Switch to HSK 1");
  await screen.findByText("Switched to HSK 1 · Ready to practise");
  await vi.waitFor(() => {
    expect(row("HSK 1")).toHaveTextContent("Current");
  });
  press("HSK 2");
  expect(screen.queryByText(/Switched to HSK 1/)).toBeNull();
  // A switch that works takes the last failure with it.
  add.mockRejectedValueOnce(new Error("broken"));
  click("Switch to HSK 2");
  await screen.findByRole("alert");
});

// Two tabs.
test("a question about the level that has become current closes", async () => {
  await picker(2);
  press("HSK 1");
  await act(() => setLevel(1));
  await vi.waitFor(() => {
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
