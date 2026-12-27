// Review mistakes: docs/writing.md §4 and §9.

import { act, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { cards } from "./cards";
import { click, open, store } from "./testing";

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
  // The later in the file, the sooner due.
  cards.slice(0, 25).forEach((card, i) => {
    store(card.char, `2999-01-${String(28 - i).padStart(2, "0")}T12:00:00Z`);
  });
  await at();
  click(/Upcoming 25/);
  click("Practise 20 early");
  expect(chars()).toBe("和好汉还国工个哥分二儿多对点的大打茶不边");
});

test("a row says its status and when it comes back", async () => {
  const soon = new Date();
  soon.setDate(soon.getDate() + 3);
  store("爱", PAST, { rating: "again" });
  store("八", soon.toISOString(), { rating: "good" });
  await at();
  click(/Upcoming 1/);
  const [missed, later] = screen.getAllByRole("listitem");
  // The screen is the list of mistakes: its rows do not say so again.
  expect(missed).not.toHaveTextContent("Mistake");
  expect(missed).toHaveTextContent("Again: Today");
  expect(later).toHaveTextContent("Learning");
  expect(later).toHaveTextContent("Good: In 3 days");
});

test("a double click on a row opens one session", async () => {
  store("爱", PAST, { rating: "again" });
  await at();
  const entries = history.length;
  const row = screen.getByRole("button", { name: /爱/ });
  // Both before the screen has changed, as on a slow phone.
  act(() => {
    row.click();
    row.click();
  });
  expect(history.length).toBe(entries + 1);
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
  const start = await screen.findByRole("button", {
    name: "Practise 5 characters",
  });
  const entries = history.length;
  act(() => {
    start.click();
    start.click();
  });
  expect(history.length).toBe(entries + 1);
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

test("the list says how a character leaves it, in Writing's own words", async () => {
  store("八", "2026-03-02T00:00:00+00:00", { rating: "again" });
  await open(2, "/writing/review");
  expect(
    await screen.findByText(
      "Characters you missed return here until you write them cleanly from memory.",
    ),
  ).toBeVisible();
});
