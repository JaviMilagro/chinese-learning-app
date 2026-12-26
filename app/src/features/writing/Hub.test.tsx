// The launcher: docs/writing.md §4.

import { fireEvent, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { open, shell, store } from "./testing";

const button = (name: string | RegExp) => screen.getByRole("button", { name });
const click = (name: string | RegExp) => {
  fireEvent.click(button(name));
};
const chars = () => new URLSearchParams(window.location.search).get("chars");
const ready = () => screen.findByRole("heading", { name: "Quick handwriting" });

test.each([
  [1, "学", "Starter 100 (shared with HSK 2)", "Start tracing"],
  [2, "比", "100 handwriting characters (HSK 1–2 list)", "Start writing"],
  [3, "选", "250 handwriting characters (150 new at HSK 3)", "Start writing"],
])("HSK %i shows its pool", async (level, preview, pool, start) => {
  await open(level);
  await ready();
  expect(screen.getByText(pool)).toBeVisible();
  expect(screen.getByText(preview)).toBeInTheDocument();
  expect(button(start)).toBeVisible();
});

test("5 characters unless another size is picked", async () => {
  await open(2);
  await ready();
  expect(button("5")).toHaveAttribute("aria-pressed", "true");
  click("Start writing");
  expect(window.location.pathname).toBe("/writing/practise");
  expect(chars()).toBe("爱八爸百半");
});

test("the picked size is the session's", async () => {
  await open(2);
  await ready();
  click("20");
  expect(button("20")).toHaveAttribute("aria-pressed", "true");
  click("Start writing");
  expect(chars()).toHaveLength(20);
});

test("a second click of a double click opens nothing more", async () => {
  await open(2);
  await ready();
  const before = history.length;
  fireEvent.click(button("Start writing"), { detail: 2 });
  expect(history.length).toBe(before);
});

test("mistakes are counted and lead to their session", async () => {
  store("爱", "2026-03-02T00:00:00+00:00", { rating: "again" });
  store("八", "2026-03-03T00:00:00+00:00", { rating: "hard" });
  store("爸", "2026-03-03T00:00:00+00:00");
  await open(2);
  expect(await screen.findByText("2 to review")).toBeVisible();
  const card = screen.getByRole("link", { name: /Review mistakes/ });
  // Its icon and the arrow.
  expect(card.querySelectorAll("svg")).toHaveLength(2);
  fireEvent.click(card);
  expect(chars()).toBe("爱八");
});

test("with no mistakes the card leads nowhere and says so", async () => {
  await open(2);
  await ready();
  expect(screen.getByText("No mistakes to review")).toBeVisible();
  expect(screen.queryByRole("link", { name: /Review mistakes/ })).toBeNull();
  // No way on, so no arrow: only its icon.
  const card = screen.getByText("Review mistakes").closest("div");
  expect(card?.querySelectorAll("svg")).toHaveLength(1);
});

test("picking a level changes the app's level and the pool", async () => {
  await open(2);
  await ready();
  click("HSK level: HSK 2");
  click("HSK 3");
  expect(
    await screen.findByText("250 handwriting characters (150 new at HSK 3)"),
  ).toBeVisible();
  await expect
    .poll(() => shell.server.profiles.get(shell.me)?.hsk_level)
    .toBe(3);
});

test("a locked level says how to unlock it, until another is picked", async () => {
  await open(1, "/writing", 2);
  await ready();
  click("HSK level: HSK 1");
  click(/HSK 3 · Locked/);
  expect(screen.getByRole("alert")).toHaveTextContent(/HSK 2 mock/);
  // The list may have stayed open.
  if (!screen.queryByRole("button", { name: "HSK 2" }))
    click("HSK level: HSK 1");
  click("HSK 2");
  expect(screen.queryByRole("alert")).toBeNull();
});

test("the header leads Home and names the section", async () => {
  await open(2);
  await ready();
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
    "Writing",
  );
  click("Back to Home");
  expect(window.location.pathname).toBe("/");
});
