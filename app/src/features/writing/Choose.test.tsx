// Choose characters: docs/writing.md §4 and §9.

import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { expect, test } from "vitest";
import { standInForDialog } from "../../ui/test-dialog";
import { cardsOf } from "./cards";
import { open, shell, store } from "./testing";

standInForDialog();
const button = (name: string | RegExp) => screen.getByRole("button", { name });
const click = (name: string | RegExp) => {
  fireEvent.click(button(name));
};
const param = (name: string) =>
  new URLSearchParams(window.location.search).get(name);
const PAST = "2026-03-02T00:00:00+00:00";
const LATER = "2999-03-02T00:00:00+00:00";
const tile = (char: string) => button(new RegExp(`^${char} `));
const tiles = () =>
  screen
    .queryAllByRole("button", { name: /^\p{Script=Han} /u })
    .map((one) => one.getAttribute("aria-label")?.charAt(0));
const type = (value: string) => {
  fireEvent.change(screen.getByRole("searchbox"), { target: { value } });
};

const at = async (level = 2, search = "") => {
  await open(level, `/writing/choose${search}`);
  await screen.findByRole("searchbox");
};

test("picks make a session in the order picked", async () => {
  await at();
  expect(button("Select at least 1 character")).toHaveAttribute(
    "aria-disabled",
    "true",
  );
  fireEvent.click(tile("八"));
  fireEvent.click(tile("爱"));
  fireEvent.click(tile("百"));
  fireEvent.click(tile("百"));
  expect(tile("八")).toHaveAttribute("aria-pressed", "true");
  expect(tile("百")).toHaveAttribute("aria-pressed", "false");
  click("Practise 2 characters");
  expect(window.location.pathname).toBe("/writing/practise");
  expect(param("chars")).toBe("八爱");
});

test("Clear drops every pick", async () => {
  await at(2, "?pick=爱八");
  click("Clear");
  expect(button("Select at least 1 character")).toHaveAttribute(
    "aria-disabled",
    "true",
  );
  expect(param("pick")).toBeNull();
});

test("the address keeps picks and search, without what is not there", async () => {
  // 安 is of HSK 3, x is no character, and 爱 is there once.
  await at(2, "?pick=爱安x爱&q=ai");
  expect(screen.getByRole("searchbox")).toHaveValue("ai");
  expect(button("Practise 1 character")).toBeEnabled();
});

test("each tile says its status, and Pick due takes what is due", async () => {
  store("爱", PAST, { rating: "again" });
  store("八", PAST);
  store("爸", LATER);
  await at();
  await waitFor(() => {
    expect(tile("爱")).toHaveAccessibleName(/, mistake$/);
  });
  expect(tile("八")).toHaveAccessibleName(/, due for review$/);
  expect(tile("爸")).toHaveAccessibleName(/, learning$/);
  expect(tile("百")).toHaveAccessibleName(/, new$/);
  click("Pick due");
  expect(param("pick")).toBe("爱八");
  expect(screen.queryByRole("button", { name: "Pick due" })).toBeNull();
});

test("search finds by hanzi, pinyin without tones and meaning", async () => {
  await at();
  for (const query of ["爱", "ai", "love"]) {
    type(query);
    expect(tiles()[0]).toBe("爱");
  }
  expect(param("q")).toBe("love");
});

test("the best matches come first", async () => {
  await at();
  // 爸 (dad) is before 打 (dǎ) in the list, and only holds "da".
  type("da");
  expect(tiles()[0]).toBe("打");
  expect(tiles()).toContain("爸");
});

test("nothing found offers all of the level again", async () => {
  await at();
  type("zzzz");
  expect(screen.getByText("No characters found")).toBeVisible();
  expect(tiles()).toEqual([]);
  click("Show all HSK 2");
  expect(screen.getByRole("searchbox")).toHaveValue("");
  expect(tiles()).toHaveLength(cardsOf(2).length);
});

test("HSK 1 says whose list it practises", async () => {
  await at(1);
  expect(screen.getByText("Starter 100 (shared with HSK 2)")).toBeVisible();
});

test("another level starts afresh, of its own", async () => {
  await at(2, "?pick=爱&q=a");
  // The level already shown keeps everything.
  click("HSK level: HSK 2");
  click("HSK 2");
  expect(param("pick")).toBe("爱");
  click("HSK level: HSK 2");
  click("HSK 3");
  await waitFor(() => {
    expect(shell.server.profiles.get(shell.me)?.hsk_level).toBe(3);
  });
  expect(await screen.findByRole("searchbox")).toHaveValue("");
  expect(window.location.search).toBe("");
});

test("a locked level says how to unlock it", async () => {
  await open(1, "/writing/choose", 1);
  await screen.findByRole("searchbox");
  click("HSK level: HSK 1");
  click(/HSK 3 · Locked/);
  expect(screen.getByRole("alert")).toHaveTextContent("Unlocks after HSK 2");
});

test("the header and the launcher's link lead here and back", async () => {
  await open(2);
  fireEvent.click(
    await screen.findByRole("link", { name: /^Choose characters/ }),
  );
  expect(window.location.pathname).toBe("/writing/choose");
  click("Back to Writing");
  expect(window.location.pathname).toBe("/writing");
});

// The marks a tile carries, by its status.
const mark = (char: string) =>
  tile(char).querySelector("[data-status]")?.getAttribute("data-status") ??
  null;

test("a mark for a mistake, a due and a mastered one, and none else", async () => {
  store("爱", PAST, { rating: "again" });
  store("八", PAST);
  store("爸", LATER);
  store("百", LATER);
  const items = shell.server.items(shell.me);
  const long = items.get("character 百");
  if (long) items.set("character 百", { ...long, interval_days: 30 });
  await at();
  await waitFor(() => {
    expect(mark("爱")).toBe("mistake");
  });
  expect(mark("八")).toBe("due");
  expect(mark("百")).toBe("mastered");
  // Learning, and new.
  expect(mark("爸")).toBeNull();
  expect(mark("半")).toBeNull();
  // A picked tile shows its check instead.
  fireEvent.click(tile("爱"));
  expect(mark("爱")).toBeNull();
});

test("what a test saved is a mistake here too", async () => {
  store("爱", PAST, {
    source: "saved_from_test",
    started: false,
    rating: null,
  });
  await at();
  await waitFor(() => {
    expect(tile("爱")).toHaveAccessibleName(/, mistake$/);
  });
  click("Pick due");
  expect(param("pick")).toBe("爱");
});

test("two taps before the screen has changed keep both", async () => {
  await at();
  const [one, two] = [tile("爱"), tile("八")];
  const entries = history.length;
  act(() => {
    one.click();
    two.click();
  });
  expect(button("Practise 2 characters")).toBeVisible();
  expect(param("pick")).toBe("爱八");
  // Back leaves the screen: it does not step through the picks.
  expect(history.length).toBe(entries);
});

test("a double click on Practise opens one session", async () => {
  await at(2, "?pick=爱");
  const entries = history.length;
  const start = button("Practise 1 character");
  act(() => {
    start.click();
    start.click();
  });
  expect(history.length).toBe(entries + 1);
});

test("a button that goes away hands the focus on", async () => {
  store("爱", PAST, { rating: "again" });
  await at();
  await screen.findByRole("button", { name: "Pick due" });
  click("Pick due");
  expect(button("Practise 1 character")).toHaveFocus();
  click("Clear");
  expect(button("Select at least 1 character")).toHaveFocus();
  type("zzzz");
  click("Show all HSK 2");
  expect(screen.getByRole("searchbox")).toHaveFocus();
});

test.each([2, 3])("HSK %i has no note on the starter list", async (level) => {
  await at(level);
  expect(screen.queryByText("Starter 100 (shared with HSK 2)")).toBeNull();
});

test("a change of level clears the message about a locked one", async () => {
  await open(2, "/writing/choose", 2);
  await screen.findByRole("searchbox");
  click("HSK level: HSK 2");
  click(/HSK 3 · Locked/);
  expect(screen.getByRole("alert")).toBeVisible();
  if (!screen.queryByRole("button", { name: "HSK 1" }))
    click("HSK level: HSK 2");
  click("HSK 1");
  expect(screen.queryByRole("alert")).toBeNull();
});

// Where the browser cannot tell whether the foot is stuck, ui/Dock draws its
// fill for what the screen says is long.
test("the foot is told when the grid is long", async () => {
  await at();
  const long = () => document.querySelector("[data-long]");
  expect(long()).not.toBeNull();
  type("爱");
  expect(long()).toBeNull();
});
