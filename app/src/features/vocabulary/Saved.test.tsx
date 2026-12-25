// The Saved tab and its deck: docs/vocabulary.md 5.1, 9.2 and 9.7.

import { act, fireEvent, screen, within } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import * as data from "../../data/functions";
import { wordsOfLevel } from "../../lib/words";
import { blank, open, shell } from "./testing";

function save(
  id: string,
  level: number,
  more: {
    source?: "saved_from_talk" | "saved_from_test";
    saved_at?: string;
    saved_at_level?: number;
    started_at?: string;
    snapshot?: object;
  } = {},
) {
  shell.server.items(shell.me).set(`word ${id}`, {
    ...blank(id),
    level,
    source: "saved_from_talk",
    saved_at: "2026-03-01T00:00:00+00:00",
    saved_at_level: 1,
    ...more,
  });
}

// What a learner at HSK 1 has kept; the last was saved while practising HSK 2.
function fill() {
  save("朋友|péngyou", 1, { started_at: "2026-03-02T00:00:00+00:00" });
  save("地图|dìtú", 3, { saved_at: "2026-03-05T00:00:00+00:00" });
  save("辣|là", 4, {
    source: "saved_from_test",
    snapshot: { word: "辣", pinyin: "là", meanings: ["spicy"] },
  });
  save("准备|zhǔnbèi", 2, { saved_at_level: 2 });
  // Studied, never saved: not a saved word.
  shell.server.items(shell.me).set("word 的|de", {
    ...blank("的|de"),
    started_at: "2026-03-02T00:00:00+00:00",
  });
}

const click = (name: string | RegExp) => {
  fireEvent.click(screen.getByRole("button", { name }));
};
const rows = () =>
  screen
    .getAllByRole("listitem")
    .map((row) => row.getAttribute("data-word")?.split("|")[0]);
const openSaved = async (level = 1, query = "") => {
  await open(level, `/vocabulary?tab=saved${query}`);
  await screen.findByRole("button", { name: /^All/ });
};

test("leaving for Home forgets the row the list was left from", async () => {
  const scroll = vi.fn();
  vi.stubGlobal("scrollBy", scroll);
  fill();
  await openSaved();
  fireEvent.click(screen.getByRole("button", { name: /^朋友/ }));
  await screen.findByText("SAVED WORD");
  act(() => {
    history.back();
  });
  // The list shows a moment after the address has changed.
  await screen.findByRole("button", { name: "Back to Home" });
  await vi.waitFor(() => {
    expect(scroll).toHaveBeenCalled();
  });
  click("Back to Home");
  scroll.mockClear();
  act(() => {
    history.back();
  });
  await screen.findByRole("button", { name: /^朋友/ });
  expect(scroll).not.toHaveBeenCalled();
  vi.unstubAllGlobals();
});

test("an empty list says how to save words", async () => {
  await open(1, "/vocabulary?tab=saved");
  expect(await screen.findByText("No saved words yet")).toBeInTheDocument();
  expect(screen.getByRole("tab", { name: "Saved 0" })).toBeInTheDocument();
});

test("words saved at this level or below, the newest first", async () => {
  fill();
  await openSaved();
  expect(screen.getByRole("tab", { name: "Saved 3" })).toBeInTheDocument();
  expect(rows()).toEqual(["地图", "朋友", "辣"]);
  // Kept from the save: it has no card, so no sound and nothing to open.
  expect(screen.getByText("spicy")).toBeInTheDocument();
  expect(screen.getByText("HSK 4")).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /^辣/ })).not.toBeInTheDocument();
  expect(
    screen.queryByRole("button", { name: "Play 辣 là" }),
  ).not.toBeInTheDocument();
  // 朋友 is in the queue already: its status says so.
  expect(screen.getByText("Learning")).toBeInTheDocument();
});

test("this level's come before the lower ones", async () => {
  fill();
  await openSaved(2);
  expect(rows()).toEqual(["准备", "地图", "朋友", "辣"]);
});

test("the filters choose the source, and the button counts what is left", async () => {
  fill();
  await openSaved();
  expect(
    screen.getByRole("button", { name: "Learn 1 saved word" }),
  ).toBeInTheDocument();
  click("Test Me (1)");
  expect(await screen.findByText("spicy")).toBeInTheDocument();
  expect(rows()).toEqual(["辣"]);
  expect(location.search).toBe("?tab=saved&source=test");
  expect(
    screen.queryByRole("button", { name: /^Learn/ }),
  ).not.toBeInTheDocument();
});

test("a source with nothing says so", async () => {
  save("朋友|péngyou", 1);
  await openSaved(1, "&source=test");
  expect(screen.getByText("Nothing saved from Test Me")).toBeInTheDocument();
});

test("a saved word above the level opens its card", async () => {
  fill();
  await openSaved();
  click(/^地图/);
  expect(await screen.findByText("SAVED WORD")).toBeInTheDocument();
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("地图");
  click("Back to Vocabulary");
  expect(await screen.findByRole("tab", { name: "Saved 3" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
});

test("the deck holds the words not started, and learning them ends it", async () => {
  fill();
  save("茶|chá", 1);
  await openSaved();
  click("Learn 2 saved words");
  expect(await screen.findByText("SAVED WORDS")).toBeInTheDocument();
  expect(screen.getByText("1 / 2")).toBeInTheDocument();
  click(/Add to review/);
  click(/Add & finish/);
  expect(
    screen.getByText("2 words added to your schedule"),
  ).toBeInTheDocument();
  await vi.waitFor(() => {
    expect(shell.server.items(shell.me).get("word 地图|dìtú")).toMatchObject({
      source: "saved_from_talk",
      level: 3,
      reps: 0,
    });
  });
});

test("a deck with nothing in it goes back to the list", async () => {
  await open(1, "/vocabulary/learn?from=saved");
  expect(await screen.findByText("No saved words yet")).toBeInTheDocument();
});

const card = (id: string) =>
  `/vocabulary/learn?word=${encodeURIComponent(id)}&from=saved`;

test("each row says where it is from, and a level above stands out", async () => {
  fill();
  await openSaved();
  const [first, second, third] = screen.getAllByRole("listitem");
  const badge = (row: HTMLElement | undefined, label: string) =>
    within(row as HTMLElement).getByText(label);
  badge(first, "Talk To Me");
  badge(third, "Test Me");
  expect(badge(first, "HSK 3").getAttribute("style")).toContain("--tone");
  expect(badge(second, "HSK 1").getAttribute("style")).toBeNull();
});

test("the Test Me deck holds no Talk To Me words", async () => {
  save("地图|dìtú", 3);
  save("茶|chá", 1, { source: "saved_from_test" });
  await openSaved(1, "&source=test");
  click("Learn 1 saved word");
  expect(await screen.findByText("SAVED WORD")).toBeInTheDocument();
  expect(screen.getByText("1 / 1")).toBeInTheDocument();
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("茶");
});

test("only a saved word above the level opens as one", async () => {
  await open(1, card("地图|dìtú"));
  await screen.findByRole("tablist");
  expect(location.pathname).toBe("/vocabulary");
});

test("a saved card above the level survives a reload", async () => {
  save("地图|dìtú", 3);
  await open(1, card("地图|dìtú"));
  expect(
    await screen.findByRole("heading", { name: "地图" }),
  ).toBeInTheDocument();
});

test("a word with no card is shown as it was kept", async () => {
  save("怪|guài", 4, {
    snapshot: { word: "怪词", pinyin: "guàicí", meanings: ["odd", ""] },
  });
  save("空|kōng", 4, { snapshot: { word: "", pinyin: "", meanings: [""] } });
  await openSaved();
  expect(screen.getByText("怪词")).toBeInTheDocument();
  expect(screen.getByText("guàicí")).toBeInTheDocument();
  expect(screen.getByText("odd")).toBeInTheDocument();
  // Empty strings are no word: the id names it.
  expect(screen.getByText("空")).toBeInTheDocument();
  expect(screen.getByText("kōng")).toBeInTheDocument();
});

// As after a reload: the words are read before the rows are.
test("a saved card waits for the rows before it gives up", async () => {
  vi.spyOn(data, "useReviewItems").mockReturnValue(undefined);
  await open(1, card("地图|dìtú"));
  await act(async () => {
    await Promise.all([1, 2, 3].map(wordsOfLevel));
    await new Promise((resolve) => setTimeout(resolve, 100));
  });
  expect(location.pathname).toBe("/vocabulary/learn");
});

test("a snapshot of the wrong shape names its word by the id", async () => {
  save("数|shù", 4, { snapshot: { word: 5, pinyin: 3, meanings: "odd" } });
  await openSaved();
  expect(screen.getByText("数")).toBeInTheDocument();
  expect(screen.getByText("shù")).toBeInTheDocument();
  expect(screen.queryByText("odd")).toBeNull();
});

test("a row with a clip plays its word", async () => {
  save("地图|dìtú", 3);
  await openSaved();
  expect(
    screen.getByRole("button", { name: "Play 地图 dìtú" }),
  ).toBeInTheDocument();
});
