// docs/contracts/app.md, A new version.

import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, useNavigate } from "react-router";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { UpdateNotice } from "./UpdateNotice";

const app = vi.hoisted(() => ({
  update: "",
  takeUpdate: vi.fn(),
  putUpdateAway: vi.fn(),
}));
vi.mock("../lib/update", () => ({
  useUpdate: () => app.update,
  takeUpdate: app.takeUpdate,
  putUpdateAway: app.putUpdateAway,
}));

const reload = vi.fn();
beforeEach(() => {
  app.update = "ready";
  reload.mockReset();
  vi.stubGlobal("location", { reload });
});
afterEach(() => {
  vi.unstubAllGlobals();
});

const at = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <UpdateNotice />
    </MemoryRouter>,
  );
const said = () => screen.queryByText("A new version is ready.");

test.each([
  "/",
  "/vocabulary?tab=saved",
  "/writing",
  "/listening",
  "/test?tab=mock",
  "/talk",
  "/profile",
  "/profile/",
])("shows on %s", (path) => {
  at(path);
  expect(said()).toBeInTheDocument();
});

// Never where a reload would lose something.
test.each([
  "/sign-in",
  "/onboarding",
  "/profile/levels",
  "/test/mock/mini",
  "/test/mock/full",
  "/test/quiz",
  "/test/speaking",
  "/vocabulary/learn",
  "/vocabulary/review",
  "/vocabulary/games/bubbles",
  "/writing/practise",
  "/writing/sentences",
  "/listening/clip",
  "/talk/live",
])("does not show on %s", (path) => {
  at(path);
  expect(said()).not.toBeInTheDocument();
});

test.each(["none", "put-away"])("says nothing while %s", (update) => {
  app.update = update;
  at("/");
  expect(said()).not.toBeInTheDocument();
});

test("Update takes it, and the cross leaves the focus on the heading", () => {
  render(
    <MemoryRouter>
      <UpdateNotice />
      <h1>Home</h1>
    </MemoryRouter>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Update" }));
  expect(app.takeUpdate).toHaveBeenCalledOnce();
  fireEvent.click(
    screen.getByRole("button", { name: "Dismiss update notice" }),
  );
  expect(app.putUpdateAway).toHaveBeenCalledOnce();
  expect(screen.getByRole("heading")).toHaveFocus();
});

test("while it loads the button keeps the focus and does no more", () => {
  app.update = "loading";
  at("/");
  const button = screen.getByRole("button", { name: "Updating…" });
  expect(button).toHaveAttribute("aria-disabled", "true");
  expect(button).toBeEnabled();
  expect(screen.queryByRole("button", { name: /^Dismiss/ })).toBeNull();
  expect(reload).not.toHaveBeenCalled();
});

test("a slow take over says what finishes it, and can be put away", () => {
  app.update = "slow";
  at("/");
  expect(
    screen.getByText("Close the app and open it again to finish updating."),
  ).toHaveFocus();
  expect(screen.queryByRole("button", { name: /Updat/ })).toBeNull();
  fireEvent.click(
    screen.getByRole("button", { name: "Dismiss update notice" }),
  );
  expect(app.putUpdateAway).toHaveBeenCalledOnce();
});

function Leave() {
  const navigate = useNavigate();
  return (
    <button type="button" onClick={() => void navigate("/")}>
      Home
    </button>
  );
}

// docs/contracts/app.md, A new version: nothing is lost to the new page.
test("the page is loaded again only on a screen of the list", () => {
  app.update = "taken";
  render(
    <MemoryRouter initialEntries={["/test/mock/mini"]}>
      <UpdateNotice />
      <Leave />
    </MemoryRouter>,
  );
  expect(reload).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Home" }));
  expect(reload).toHaveBeenCalledOnce();
});
