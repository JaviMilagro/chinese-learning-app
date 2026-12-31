// docs/contracts/app.md, A new version.

import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { beforeEach, expect, test, vi } from "vitest";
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

beforeEach(() => {
  app.update = "ready";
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

test("Update takes it and the cross puts it away", () => {
  at("/");
  fireEvent.click(screen.getByRole("button", { name: "Update" }));
  expect(app.takeUpdate).toHaveBeenCalledOnce();
  fireEvent.click(
    screen.getByRole("button", { name: "Dismiss update notice" }),
  );
  expect(app.putUpdateAway).toHaveBeenCalledOnce();
});

test("while it loads there is nothing to press", () => {
  app.update = "loading";
  at("/");
  expect(screen.getByRole("button", { name: "Updating…" })).toBeDisabled();
  expect(screen.queryByRole("button", { name: /^Dismiss/ })).toBeNull();
});
