// The Saved tab and its deck: docs/vocabulary.md 5.1, 9.2 and 9.7.

import { fireEvent, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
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
  await open(1, "/vocabulary/learn?deck=saved");
  expect(await screen.findByText("No saved words yet")).toBeInTheDocument();
});
