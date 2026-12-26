// The profile: docs/account.md §3.4 and §8.

import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { BrowserRouter, useRoutes } from "react-router";
import { beforeEach, expect, test, vi, afterEach } from "vitest";
import { signIn } from "../../data/fake-supabase";
import { putReviews, setLevel } from "../../data/functions";
import { onboarded, setUpShell } from "../../data/test-shell";
import { addToReview, NEW_STATE } from "../../lib/srs";
import { wordsOfLevel } from "../../lib/words";
import { standInForDialog } from "../../ui/test-dialog";
import { profileRoutes } from "./profileRoutes";
import { button, click, connection } from "./testing";

const account = vi.hoisted(() => ({ method: "email" }));
vi.mock("../../data/account", async (actual) => ({
  ...(await actual<typeof import("../../data/account")>()),
  useAuthUser: () => ({ givenName: "", method: account.method }),
}));

const shell = setUpShell("profile");
standInForDialog();

// React reports markup no browser allows, such as a paragraph inside another,
// only the first time: so no test in this file may log an error.
beforeEach(() => {
  vi.spyOn(console, "error");
});
afterEach(() => {
  expect(console.error).not.toHaveBeenCalled();
});

beforeEach(() => {
  account.method = "email";
});

const Screens = () =>
  useRoutes([...profileRoutes, { path: "/", element: <h1>Home</h1> }]);

async function open(profile: Partial<ReturnType<typeof onboarded>> = {}) {
  shell.server.profiles.set(shell.me, { ...onboarded(), ...profile });
  history.replaceState(null, "", "/profile");
  await signIn(shell.client, shell.me);
  render(
    <BrowserRouter>
      <Screens />
    </BrowserRouter>,
  );
  await screen.findByText(profile.display_name ?? "Ana");
}

const type = (value: string) => {
  fireEvent.change(screen.getByLabelText("Display name"), {
    target: { value },
  });
};
const level = () => screen.getByRole("region", { name: "Current level" });
test("the name, its initial and how the learner signed in", async () => {
  await open({ display_name: "émile" });
  expect(screen.getByText("É")).toBeInTheDocument();
  expect(screen.getByText("Signed in with email link")).toBeInTheDocument();
  expect(document.title).toBe("Profile · Learn Chinese");
});

test("a Google learner is told so", async () => {
  account.method = "google";
  await open();
  expect(screen.getByText("Signed in with Google")).toBeInTheDocument();
});

// docs/account.md §8: no mock taken yet. No score is made up.
test("with no mock there is no score, only the pass line", async () => {
  await open({ hsk_level: 1, highest_unlocked_level: 1 });
  expect(level()).toHaveTextContent("HSK 1 300 words");
  expect(level()).toHaveTextContent("No HSK 1 mock taken yet");
  expect(level()).toHaveTextContent("Pass ≥ 120");
  expect(level()).not.toHaveTextContent("Estimated");
});

// docs/account.md §2: the mock is that of the highest unlocked level.
test("moved down, the mock named is still the highest one", async () => {
  await open({ hsk_level: 1, highest_unlocked_level: 2 });
  expect(level()).toHaveTextContent("No HSK 2 mock taken yet");
  expect(level()).toHaveTextContent("Pass ≥ 180");
});

test("above the content, the mock is HSK 3's and more comes later", async () => {
  await open({ hsk_level: 3, highest_unlocked_level: 4 });
  expect(level()).toHaveTextContent("No HSK 3 mock taken yet");
  click("View breakdown");
  expect(level()).toHaveTextContent("Next level: HSK 5");
  expect(level()).toHaveTextContent("Coming later");
});

// docs/account.md §3.4: words started, up to the level, of the word cards.
test("the breakdown counts the words started and names the next rule", async () => {
  await open({ hsk_level: 2, highest_unlocked_level: 2 });
  const [first, second] = await wordsOfLevel(1);
  const [third] = await wordsOfLevel(3);
  if (!first || !second || !third) throw new Error("no words");
  await act(() => setLevel(2));
  await act(() =>
    putReviews(
      [first, second].map((word) => ({
        kind: "word" as const,
        itemKey: word.id,
        level: 1,
        ...addToReview(NEW_STATE, new Date()),
      })),
    ),
  );
  click("View breakdown");
  await vi.waitFor(() => {
    expect(level()).toHaveTextContent("Vocabulary started2 / 497");
  });
  expect(level()).toHaveTextContent("Next level: HSK 3 (1,011 words)");
  expect(level()).toHaveTextContent(
    "Score 180 / 300 on the HSK 2 mock to unlock HSK 3",
  );
});

test("a new name is checked, saved and shown", async () => {
  await open();
  click("Edit name");
  expect(document.activeElement).toBe(screen.getByLabelText("Display name"));
  type("   ");
  expect(button("Save name")).toHaveAttribute("aria-disabled", "true");
  expect(screen.queryByRole("alert")).toBeNull();
  click("Save name");
  expect(screen.getByRole("alert")).toHaveTextContent(
    "Enter 1–40 characters for your display name.",
  );
  type(" Bea ");
  click("Save name");
  await screen.findByText("Bea");
  expect(shell.server.profiles.get(shell.me)?.display_name).toBe("Bea");
  expect(document.activeElement).toBe(button("Edit name"));
});

test("Cancel leaves the name, and a failed save says so", async () => {
  await open();
  click("Edit name");
  type("Bea");
  click("Cancel");
  expect(screen.getByText("Ana")).toBeInTheDocument();
  click("Edit name");
  expect(screen.getByLabelText("Display name")).toHaveValue("Ana");
  shell.server.state.down = true;
  type("Bea");
  click("Save name");
  expect(button("Save name")).toHaveAttribute("aria-disabled", "true");
  await screen.findByText(/name was not saved/);
  shell.server.state.down = false;
  click("Save name");
  await screen.findByText("Bea");
});

// docs/account.md §8, Offline.
test("offline, the name cannot be changed, and it says why", async () => {
  await open();
  connection(false);
  expect(screen.getByText("Offline")).toBeInTheDocument();
  expect(button("Edit name")).toBeDisabled();
  expect(
    screen.getByText("Needs internet to update your account."),
  ).toBeInTheDocument();
});

test("a name being edited is not sent once offline", async () => {
  await open();
  click("Edit name");
  type("Bea");
  connection(false);
  click("Save name");
  expect(screen.getByRole("status")).toHaveTextContent("Needs internet");
  connection(true);
  expect(shell.server.profiles.get(shell.me)?.display_name).toBe("Ana");
});

// docs/account.md §9, decision 8.
test("the privacy sheet carries the same text as sign-in", async () => {
  await open();
  click("Privacy & stored data");
  const sheet = screen.getByRole("dialog", { name: "Privacy & stored data" });
  expect(sheet).toHaveTextContent("Anthropic keeps requests");
  fireEvent.click(within(sheet).getByRole("button", { name: "Done" }));
  expect(screen.queryByRole("dialog")).toBeNull();
});

// docs/contracts/content.md, Serving.
test("the three credits, each with its licence", async () => {
  await open();
  click("Credits");
  const sheet = screen.getByRole("dialog", { name: "Credits" });
  for (const licence of [
    "CC BY-SA 4.0",
    "Arphic Public License",
    "LGPL v3 or later",
  ])
    expect(within(sheet).getByRole("link", { name: licence })).toHaveAttribute(
      "target",
      "_blank",
    );
  click("Close");
  expect(screen.queryByRole("dialog")).toBeNull();
});

// docs/contracts/app.md, Offline: unsent changes are warned about first.
test("signing out from the sheet warns, then ends the session", async () => {
  await open();
  shell.server.state.down = true;
  await act(() => setLevel(3));
  click("Sign out");
  const sheet = screen.getByRole("dialog", {
    name: "Sign out on this device?",
  });
  fireEvent.click(within(sheet).getByRole("button", { name: "Sign out" }));
  await within(sheet).findByText(/1 change has not been saved/);
  fireEvent.click(
    within(sheet).getByRole("button", { name: "Sign out and delete" }),
  );
  await vi.waitFor(() => {
    expect(shell.server.ended).toContain(shell.me);
  });
});

test("Back leads Home when the app was opened here", async () => {
  await open();
  click("Back");
  await screen.findByRole("heading", { name: "Home" });
});
