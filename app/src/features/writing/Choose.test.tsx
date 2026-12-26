// Choose characters: docs/writing.md §4 and §9.

import { fireEvent, screen, waitFor } from "@testing-library/react";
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
  expect(button("Select at least 1 character")).toBeDisabled();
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
  expect(button("Select at least 1 character")).toBeDisabled();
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
