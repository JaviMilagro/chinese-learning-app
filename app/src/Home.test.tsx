// The first Home: docs/contracts/app.md, Offline and Screens.

import { act, fireEvent, render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { App } from "./App";
import { signIn } from "./data/fake-supabase";
import { setLevel } from "./data/functions";
import { currentLearner } from "./data/learner";
import { SLOW_MS } from "./Home";
import * as words from "./lib/words";
import { onboarded, setUpShell } from "./data/test-shell";

const shell = setUpShell("home");
const click = (name: string) => {
  fireEvent.click(screen.getByRole("button", { name }));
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
  expect(screen.getAllByRole("listitem").map((i) => i.textContent)).toEqual([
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
  expect(screen.getByRole("alert")).toHaveTextContent("Reload the page");
});

test("signing out leads to the sign-in screen", async () => {
  await home();
  await list();
  click("Sign out");
  await screen.findByLabelText("Email address");
});

test("signing out with unsent changes warns first", async () => {
  await home();
  await list();
  shell.server.state.down = true;
  await act(() => setLevel(3));
  click("Sign out");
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
  click("Sign out");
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
  click("Sign out");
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
  const [first] = screen.getAllByRole("button", { name: "Dismiss" });
  fireEvent.click(first as HTMLElement);
  // docs/contracts/app.md, Screens: a failure is said.
  await says(/That did not work/);
});

test("a refused change is listed, in words, until dismissed", async () => {
  await home();
  await list();
  const { outbox } = await currentLearner();
  await act(() => outbox.add({ fn: "set_level", args: { p_level: 4 } }));
  await says(/Change of level/);
  expect(document.body).not.toHaveTextContent("level_not_available");
  await act(() => outbox.add({ fn: "set_level", args: { p_level: 5 } }));
  await vi.waitFor(() => {
    expect(screen.getAllByRole("button", { name: "Dismiss" })).toHaveLength(2);
  });
  const dismiss = async (left: number) => {
    const [first] = screen.getAllByRole("button", { name: "Dismiss" });
    fireEvent.click(first as HTMLElement);
    await vi.waitFor(() => {
      expect(screen.queryAllByRole("button", { name: "Dismiss" })).toHaveLength(
        left,
      );
    });
  };
  // docs/contracts/app.md, Screens: the focus is never left on nothing.
  await dismiss(1);
  await vi.waitFor(() => {
    expect(document.activeElement).toHaveTextContent(
      "Changes the server refused",
    );
  });
  await dismiss(0);
  await vi.waitFor(() => {
    expect(document.activeElement).toBe(
      screen.getByRole("heading", { level: 1 }),
    );
  });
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
  expect(screen.getByRole("alert")).toHaveTextContent("Reload the page");
});
