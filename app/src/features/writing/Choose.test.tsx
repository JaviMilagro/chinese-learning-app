// Choose characters: docs/writing.md §4 and §9.

import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { expect, test } from "vitest";
import groups from "../../../../data/content/characters/groups.json";
import { standInForDialog } from "../../ui/test-dialog";
import { cards, cardsOf } from "./cards";
import { button, click, open, param, shell, store } from "./testing";

standInForDialog();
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
const filter = (name: RegExp | string) => {
  click(/^Filter/);
  click(name);
  click("Done");
};

const at = async (level = 2, search = "") => {
  await open(level, `/writing/choose${search}`);
  await screen.findByRole("button", { name: /^Filter/ });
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

test("a status filter shows those alone", async () => {
  store("爱", PAST, { rating: "again" });
  store("八", PAST);
  await at();
  await waitFor(() => {
    expect(tile("爱")).toHaveAccessibleName(/mistake/);
  });
  filter(/^Due 2$/);
  expect(tiles()).toEqual(["爱", "八"]);
  expect(button("Filter (1)")).toBeVisible();
  filter(/^Mistakes 1$/);
  expect(tiles()).toEqual(["爱"]);
  filter(/^New/);
  expect(tiles()).toHaveLength(cardsOf(2).length - 2);
  filter("Reset");
  expect(tiles()).toHaveLength(cardsOf(2).length);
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

test.each([1, 2, 3])(
  "HSK %i groups its own characters by component and look-alike",
  async (level) => {
    const own = new Set(cardsOf(level).map((card) => card.char));
    await at(level);
    filter("Components");
    expect(screen.queryByRole("searchbox")).toBeNull();
    expect(tiles()).toEqual(
      groups.components.flatMap((g) => g.chars.filter((c) => own.has(c))),
    );
    filter("Look-alikes");
    expect(button("Filter · Look-alikes")).toBeVisible();
    expect(tiles()).toEqual(
      groups.lookalikes.filter((p) => p.every((c) => own.has(c))).flat(),
    );
  },
);

test("every group and pair is made of characters with a card", () => {
  const all = new Set(cards.map((card) => card.char));
  const used = [
    ...groups.components.flatMap((g) => g.chars),
    ...groups.lookalikes.flat(),
  ];
  expect(used.filter((char) => !all.has(char))).toEqual([]);
});

test("Pick all and Pick pair add to the picks", async () => {
  await at(2, "?pick=爱&mode=lookalikes");
  click("Pick pair 人 · 八");
  expect(param("pick")).toBe("爱人八");
  filter("Components");
  click("Pick all 门 door");
  expect(param("pick")).toBe("爱人八间们");
});

test("a group of one character has no Pick all", async () => {
  const own = new Set(cardsOf(2).map((card) => card.char));
  const sizes = groups.components.map(
    (g) => g.chars.filter((char) => own.has(char)).length,
  );
  await at(2);
  filter("Components");
  expect(sizes).toContain(1);
  expect(screen.getAllByRole("button", { name: /^Pick all/ })).toHaveLength(
    sizes.filter((size) => size > 1).length,
  );
});

test("HSK 1 says whose list it practises", async () => {
  await at(1);
  expect(screen.getByText("Starter 100 (shared with HSK 2)")).toBeVisible();
});

test("another level starts afresh, of its own", async () => {
  await at(2, "?pick=爱&show=new&q=a");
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
  await screen.findByRole("button", { name: /^Filter/ });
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
  // A click here moves no focus: each button is given it first.
  button("Pick due").focus();
  click("Pick due");
  expect(button("Practise 1 character")).toHaveFocus();
  button("Clear").focus();
  click("Clear");
  expect(button("Select at least 1 character")).toHaveFocus();
  type("zzzz");
  button("Show all HSK 2").focus();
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

const pressed = (name: RegExp) => button(name).getAttribute("aria-pressed");

test("picking a status returns to all characters", async () => {
  await at(2, "?mode=components");
  click(/^Filter/);
  click(/^New/);
  click("Done");
  expect(param("mode")).toBeNull();
  expect(screen.getByRole("searchbox")).toBeVisible();
});

test("picking a mode clears the status", async () => {
  await at(2, "?show=due");
  click(/^Filter/);
  click("Components");
  expect(param("show")).toBeNull();
  expect(pressed(/^Due/)).toBe("false");
});

test.each(["components", "lookalikes"])("Reset leaves %s", async (mode) => {
  await at(2, `?mode=${mode}&q=ai&pick=爱`);
  click(/^Filter/);
  click("Reset");
  click("Done");
  expect(screen.getByRole("searchbox")).toHaveValue("ai");
  expect(param("mode")).toBeNull();
  expect(param("pick")).toBe("爱");
});

test("Show all clears the status and the search", async () => {
  await at(2, "?show=mistake&q=ai");
  click("Show all HSK 2");
  expect(screen.getByRole("searchbox")).toHaveValue("");
  expect(window.location.search).toBe("");
  expect(tiles()).toHaveLength(cardsOf(2).length);
});

test.each([
  ["due", "due"],
  ["mistake", "a mistake"],
  ["new", "new"],
])("an empty %s status says so, not how to search", async (show, words) => {
  // Every character studied, so that none is new, due or a mistake.
  for (const card of cardsOf(2)) store(card.char, LATER);
  await at(2, `?show=${show}`);
  expect(
    await screen.findByText(`No HSK 2 character that is ${words}.`),
  ).toBeVisible();
  expect(screen.queryByText(/Try a character/)).toBeNull();
});

test("with a status on, an empty search names it", async () => {
  await at(2, "?show=mistake&q=爱");
  expect(
    screen.getByText(
      "No HSK 2 character that is a mistake matches that search.",
    ),
  ).toBeVisible();
});

test("a status keeps the picks, and a mode keeps the search", async () => {
  await at(2, "?pick=爱&q=ai");
  filter(/^New/);
  expect(param("pick")).toBe("爱");
  filter("Components");
  expect(param("q")).toBe("ai");
  expect(param("pick")).toBe("爱");
});

test("a component without a character of the level has no heading", async () => {
  const own = new Set(cardsOf(2).map((card) => card.char));
  const headings = groups.components
    .filter((group) => group.chars.some((char) => own.has(char)))
    .map((group) => group.component);
  // Some groups are of HSK 3 alone.
  expect(headings.length).toBeLessThan(groups.components.length);
  await at(2, "?mode=components");
  expect(
    screen
      .getAllByRole("heading", { level: 2 })
      .map((heading) => heading.querySelector("span")?.textContent),
  ).toEqual(headings);
});

test.each(["components", "lookalikes"])(
  "%s: no starter note, and the foot is told it is long",
  async (mode) => {
    await at(1, `?mode=${mode}`);
    expect(screen.queryByText("Starter 100 (shared with HSK 2)")).toBeNull();
    expect(document.querySelector("[data-long]")).not.toBeNull();
  },
);
