// The start screen of Talk To Me (docs/talk-to-me.md §4.1).

import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { expect, test } from "vitest";
import { signIn } from "../../data/fake-supabase";
import { lockHint } from "../../lib/format";
import { onboarded, setUpShell } from "../../data/test-shell";
import { standInForDialog } from "../../ui/test-dialog";
import { englishHelp } from "./englishHelp";
import { talkRoutes } from "./routes";
import { topicsOf } from "./topics";

const shell = setUpShell("talk");
standInForDialog();

async function open(level = 2, highest = 3, sections = ["talk"]) {
  localStorage.setItem("open-sections", JSON.stringify(sections));
  shell.server.profiles.set(shell.me, {
    ...onboarded(),
    hsk_level: level,
    highest_unlocked_level: highest,
  });
  await act(async () => {
    await signIn(shell.client, shell.me);
  });
  const router = createMemoryRouter(
    [...talkRoutes, { path: "*", element: null }],
    { initialEntries: ["/talk"] },
  );
  render(<RouterProvider router={router} />);
  await screen.findByRole("button", { name: "Conversation settings" });
  return () => router.state.location.pathname + router.state.location.search;
}

const click = (name: string | RegExp) => {
  fireEvent.click(screen.getByRole("button", { name }));
};

test("while the server has not opened it, there is no way into a talk", async () => {
  await open(2, 3, ["marking"]);
  expect(screen.getByText("Talk To Me is coming soon.")).toBeVisible();
  expect(screen.queryByRole("button", { name: "Start talking" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Give me a topic" })).toBeNull();
});

test("Start talking begins a free talk, once", async () => {
  const where = await open();
  fireEvent.click(screen.getByRole("button", { name: "Start talking" }), {
    detail: 2,
  });
  expect(where()).toBe("/talk");
  click("Start talking");
  await act(async () => {});
  expect(where()).toBe("/talk/live");
});

test("a topic of the learner's level begins a talk about it", async () => {
  const where = await open(3);
  click("Give me a topic");
  const sheet = within(screen.getByRole("dialog", { name: "Pick a topic" }));
  const [first] = await topicsOf(3);
  const links = await sheet.findAllByRole("link");
  expect(links).toHaveLength((await topicsOf(3)).length);
  expect(links[0]).toHaveTextContent(first?.scene ?? "");
  expect(sheet.getByText("HSK 3 · Tap one to start talking")).toBeVisible();
  fireEvent.click(links[0] as HTMLElement);
  await act(async () => {});
  expect(where()).toBe(`/talk/live?topic=${first?.id ?? ""}`);
});

test("above the levels with content, the topics are the highest's", async () => {
  await open(5, 5);
  click("Give me a topic");
  expect(
    screen.getByText("HSK 3 · Tap one to start talking"),
  ).toBeInTheDocument();
});

test.each([1, 2, 3])("HSK %i has its topics", async (level) => {
  expect((await topicsOf(level)).length).toBeGreaterThan(0);
});

test.each([
  [1, "Guided"],
  [2, "Guided"],
  [3, "When stuck"],
])("HSK %i starts with its own English help", async (level, name) => {
  await open(level);
  click("Conversation settings");
  expect(
    screen.getByRole("button", { name, pressed: true }),
  ).toBeInTheDocument();
});

test("English help once picked is kept, at any level", async () => {
  await open(1);
  click("Conversation settings");
  click("None");
  expect(screen.getByText(/^Mandarin only\./)).toBeVisible();
  click("Close");
  expect(screen.queryByRole("dialog")).toBeNull();
  click("Conversation settings");
  expect(
    screen.getByRole("button", { name: "None", pressed: true }),
  ).toBeInTheDocument();
  expect(englishHelp(3)).toBe("none");
  localStorage.setItem("talk.englishHelp", "loud");
  expect(englishHelp(3)).toBe("stuck");
});

test("the level is changed for the whole app, and a locked one says how to open it", async () => {
  // jsdom lays nothing out.
  Element.prototype.scrollIntoView = () => undefined;
  await open(1, 2);
  click("Conversation settings");
  click("HSK level: HSK 1");
  click(/^HSK 3/);
  expect(screen.getByText(lockHint(3, 2))).toBeVisible();
  expect(shell.server.profiles.get(shell.me)?.hsk_level).toBe(1);
  click("HSK level: HSK 1");
  click("HSK 2");
  expect(
    await screen.findByRole("button", { name: "HSK level: HSK 2" }),
  ).toBeInTheDocument();
  // The screen says so before the server has it.
  await waitFor(() => {
    expect(shell.server.profiles.get(shell.me)?.hsk_level).toBe(2);
  });
  expect(screen.queryByText(lockHint(3, 2))).toBeNull();
  // Its own English help, none having been picked.
  expect(
    screen.getByRole("button", { name: "Guided", pressed: true }),
  ).toBeInTheDocument();
});

test("the level's own English help follows the level", async () => {
  Element.prototype.scrollIntoView = () => undefined;
  await open(2);
  click("Conversation settings");
  click("HSK level: HSK 2");
  click("HSK 3");
  expect(
    await screen.findByRole("button", { name: "When stuck", pressed: true }),
  ).toBeInTheDocument();
});
