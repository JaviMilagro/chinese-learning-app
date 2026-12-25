// Home: design/Main.dc.html and docs/contracts/app.md, Offline and Screens.

import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { App } from "./App";
import { signIn } from "./data/fake-supabase";
import { setLevel } from "./data/functions";
import { currentLearner } from "./data/learner";
import * as words from "./lib/words";
import { onboarded, setUpShell } from "./data/test-shell";
import { SLOW_MS } from "./ui/Loading";
import { standInForDialog } from "./ui/test-dialog";

const shell = setUpShell("home");
standInForDialog();
const click = (name: string) => {
  fireEvent.click(screen.getByRole("button", { name }));
};
// Signing out is behind Home's Profile button.
const signOutButton = () => {
  click("Profile");
  click("Sign out");
};
const says = (text: RegExp) => screen.findByText(text);
const list = () => screen.findByRole("heading", { name: /^HSK \d · / });
const home = async () => {
  shell.server.profiles.set(shell.me, onboarded());
  await signIn(shell.client, shell.me);
  render(<App />);
};
const preloadError = () => {
  act(() => {
    dispatchEvent(new Event("vite:preloadError"));
  });
};

test("Home lists the words of the current level by rank", async () => {
  const card = (id: string, rank: number) =>
    ({ id, rank, word: id, pinyin: "", meanings: [] }) as unknown as words.Card;
  vi.spyOn(words, "wordsOfLevel").mockResolvedValue([
    card("second", 2),
    card("first", 1),
  ]);
  await home();
  expect(await list()).toHaveTextContent("HSK 2 · 2 words");
  const rows = within(screen.getByRole("list", { name: /^HSK 2/ }));
  expect(rows.getAllByRole("listitem").map((i) => i.textContent)).toEqual([
    "first  · ",
    "second  · ",
  ]);
  await vi.waitFor(() => {
    expect(document.activeElement).toBe(
      screen.getByRole("heading", { level: 1 }),
    );
  });
  expect(document.title).toBe("Home · Learn Chinese");
});

test("words that cannot be loaded are said, once", async () => {
  vi.spyOn(words, "wordsOfLevel").mockRejectedValue(new Error("gone"));
  await home();
  await says(/words could not be loaded/);
  // After a new version, the app's own message is enough.
  preloadError();
  expect(screen.getAllByRole("button", { name: "Reload" })).toHaveLength(1);
  expect(screen.getByRole("alert")).toHaveTextContent(
    "A part of the app could not be loaded",
  );
});

test("signing out leads to the sign-in screen", async () => {
  await home();
  await list();
  signOutButton();
  await screen.findByLabelText("Email address");
});

test("signing out with unsent changes warns first", async () => {
  await home();
  await list();
  shell.server.state.down = true;
  await act(() => setLevel(3));
  signOutButton();
  await says(/1 change has not been saved/);
  await vi.waitFor(() => {
    expect(document.activeElement).toHaveTextContent("Stay signed in");
  });
  click("Stay signed in");
  expect(document.activeElement).toBe(
    screen.getByRole("button", { name: "Sign out" }),
  );

  await act(() => setLevel(1));
  click("Sign out");
  await says(/2 changes have not been saved/);
  click("Sign out and delete");
  await screen.findByLabelText("Email address");
});

test("a wipe that fails still signs out, here and on the server", async () => {
  await home();
  await list();
  vi.spyOn(indexedDB, "deleteDatabase").mockImplementationOnce(() => {
    throw new Error("broken");
  });
  signOutButton();
  await vi.waitFor(() => {
    expect(screen.queryByRole("button", { name: "Sign out" })).toBeNull();
  });
  await vi.waitFor(() => {
    expect(shell.server.ended).toContain(shell.me);
  });
});

test("a sign-out that cannot begin says so", async () => {
  await home();
  await list();
  const { outbox } = await currentLearner();
  vi.spyOn(outbox, "unsent").mockRejectedValueOnce(new Error("broken"));
  signOutButton();
  await says(/That did not work/);
});

test("each kind of refused change has its words", async () => {
  await home();
  await list();
  const { outbox } = await currentLearner();
  const refused = ["set_level", "put_reviews", "save_items"].map((fn, i) => ({
    id: i + 1,
    fn,
    args: {},
    reason: "no",
  }));
  vi.spyOn(outbox, "refused").mockResolvedValue(refused);
  vi.spyOn(outbox, "dismiss").mockRejectedValue(new Error("broken"));
  await act(() => outbox.add({ fn: "set_level", args: { p_level: 1 } }));
  await says(/Change of level/);
  await says(/Practice results/);
  await says(/Saved items/);
  click("Dismiss");
  // docs/contracts/app.md, Screens: a failure is said.
  await says(/That did not work/);
});

// Home, with one change of level that the server refused.
async function refusedOnce() {
  await home();
  await list();
  const { outbox } = await currentLearner();
  await act(() => outbox.add({ fn: "set_level", args: { p_level: 4 } }));
  await says(/Change of level/);
  return outbox;
}

test("refused changes name each kind once, and are dismissed together", async () => {
  const outbox = await refusedOnce();
  expect(document.body).not.toHaveTextContent("level_not_available");
  await act(() => outbox.add({ fn: "set_level", args: { p_level: 5 } }));
  // Refused after the two changes of level: once it shows, they both do.
  const item = {
    kind: "word",
    item_key: "x",
    level: 4,
    started_at: "2026-01-01",
  };
  await act(() => outbox.add({ fn: "put_reviews", args: { p_items: [item] } }));
  await says(/Practice results/);
  screen.getByRole("heading", { name: "Changes that could not be saved" });
  expect(screen.getAllByText("Change of level")).toHaveLength(1);
  click("Dismiss");
  // docs/contracts/app.md, Screens: the focus is never left on nothing.
  await vi.waitFor(() => {
    expect(document.activeElement).toBe(
      screen.getByRole("heading", { level: 1 }),
    );
  });
  await vi.waitFor(() => {
    expect(screen.queryByText("Change of level")).toBeNull();
  });
  expect(await outbox.refused()).toEqual([]);
});

test("a change refused while the list is dismissed stays listed", async () => {
  const outbox = await refusedOnce();
  const dismiss = outbox.dismiss.bind(outbox);
  // Another is refused between the press and the removal.
  vi.spyOn(outbox, "dismiss").mockImplementationOnce(async (id) => {
    await outbox.add({ fn: "set_level", args: { p_level: 5 } });
    await vi.waitFor(async () => {
      expect(await outbox.refused()).toHaveLength(2);
    });
    await dismiss(id);
  });
  click("Dismiss");
  await vi.waitFor(() => {
    expect(document.activeElement).toHaveTextContent(
      "Changes that could not be saved",
    );
  });
  screen.getByText("Change of level");
  expect(await outbox.refused()).toHaveLength(1);
});

test("a long wait offers a way out", async () => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  shell.server.state.down = true;
  await home();
  expect(screen.getByRole("status")).toHaveTextContent("Loading");
  act(() => {
    vi.advanceTimersByTime(SLOW_MS);
  });
  const reload = vi.fn();
  const { href, origin, pathname, search, hash } = location;
  vi.stubGlobal("location", { href, origin, pathname, search, hash, reload });
  click("Reload");
  expect(reload).toHaveBeenCalledOnce();
});

test("a part that cannot be fetched asks for a reload", async () => {
  await home();
  await list();
  preloadError();
  expect(screen.getByRole("alert")).toHaveTextContent(
    "A part of the app could not be loaded",
  );
});

// Its sections have no screens yet, so no tile leads anywhere.
test("Home greets the learner and shows the sections to come", async () => {
  await home();
  await list();
  expect(screen.getByText("你好").parentElement).toHaveTextContent(
    "你好，Ana · nǐ hǎo",
  );
  const sections = within(
    screen.getByRole("navigation", { name: "Sections" }),
  ).getAllByRole("listitem");
  expect(sections.map((item) => item.textContent)).toEqual([
    "写作 · xiězuòWritingComing soon写",
    "词汇 · cíhuìVocabularyComing soon词汇cíhuì学字",
    "听力 · tīnglìListeningComing soon",
    "测试 · cèshìTest MeComing soon",
    "Talk To MeComing soon",
  ]);
  expect(screen.queryByRole("link")).toBeNull();
});

test("the profile sheet closes back to its button", async () => {
  await home();
  await list();
  const profile = screen.getByRole("button", { name: "Profile" });
  profile.focus();
  click("Profile");
  screen.getByRole("dialog", { name: "Profile" });
  click("Close");
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(document.activeElement).toBe(profile);
});
