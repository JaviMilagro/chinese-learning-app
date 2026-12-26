// Review mistakes: docs/writing.md §4 and §9.

import { fireEvent, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { cards } from "./cards";
import { open, store } from "./testing";

const click = (name: string | RegExp) => {
  fireEvent.click(screen.getByRole("button", { name }));
};
const chars = () => new URLSearchParams(window.location.search).get("chars");
const PAST = "2026-03-02T00:00:00+00:00";
const LATER = "2999-03-02T00:00:00+00:00";

const at = async (level = 2) => {
  await open(level, "/writing/review");
  // Each state of the screen has such a button.
  await screen.findByRole("button", { name: /^Practise/ });
};
const rows = () =>
  screen.queryAllByRole("listitem").map((row) => row.textContent.charAt(0));

test("the mistakes are listed, saved ones first, and practised together", async () => {
  store("爱", PAST, { rating: "again" });
  store("八", PAST, { rating: "good" });
  store("爸", LATER, { rating: "hard" });
  store("百", PAST, {
    source: "saved_from_test",
    started: false,
    rating: null,
  });
  await at();
  expect(await screen.findByText("Saved from a test")).toBeVisible();
  expect(rows()).toEqual(["百", "爱", "爸"]);
  expect(screen.getByText("复习 · fùxí · HSK 2")).toBeVisible();
  click("Practise 3 mistakes");
  expect(chars()).toBe("百爱爸");
});

test("a row practises its character alone", async () => {
  store("爱", PAST, { rating: "again" });
  await at();
  click(/爱/);
  expect(chars()).toBe("爱");
});

test("Upcoming is closed, soonest first, and holds no mistake", async () => {
  store("爱", PAST, { rating: "again" });
  store("八", LATER, { rating: "good" });
  store("爸", PAST, { rating: "easy" });
  await at();
  click(/Upcoming 2/);
  expect(rows()).toEqual(["爱", "爸", "八"]);
  click("Practise 2 early");
  expect(chars()).toBe("爸八");
});

test("no more than twenty are practised early", async () => {
  for (const card of cards.slice(0, 25)) store(card.char, LATER);
  await at();
  click(/Upcoming 25/);
  click("Practise 20 early");
  expect(Array.from(chars() ?? "")).toHaveLength(20);
});

test("with no mistakes it says why and offers five characters", async () => {
  await at();
  expect(
    await screen.findByRole("heading", { name: "No mistakes to review" }),
  ).toBeVisible();
  expect(screen.queryByText(/Upcoming/)).toBeNull();
  click("Practise 5 characters");
  expect(chars()).toBe("爱八爸百半");
});

test("a second click of a double click does not practise twice", async () => {
  await at();
  fireEvent.click(
    await screen.findByRole("button", { name: "Practise 5 characters" }),
    { detail: 2 },
  );
  expect(window.location.pathname).toBe("/writing/review");
});

test("another level's characters are not listed", async () => {
  store("安", PAST, { rating: "again", level: 3 });
  await at(2);
  expect(
    await screen.findByRole("heading", { name: "No mistakes to review" }),
  ).toBeVisible();
});

test("an empty list also leads to Choose characters", async () => {
  await at();
  click("Choose characters");
  expect(window.location.pathname).toBe("/writing/choose");
});

test("the header leads to Writing", async () => {
  await at();
  click("Back to Writing");
  expect(window.location.pathname).toBe("/writing");
});
