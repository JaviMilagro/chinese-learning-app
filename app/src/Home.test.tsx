// Home: design/Main.dc.html and docs/contracts/app.md, Offline and Screens.

import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { App } from "./App";
import { signIn } from "./data/fake-supabase";
import { setLevel } from "./data/functions";
import { currentLearner } from "./data/learner";
import { onboarded, setUpShell } from "./data/test-shell";
import { later } from "./features/account/testing";
import { standInForDialog } from "./ui/test-dialog";

const shell = setUpShell("home");
standInForDialog();
const click = (name: string) => {
  fireEvent.click(screen.getByRole("button", { name }));
};
// Signing out is on the profile, behind Home's Profile link.
const sheet = () =>
  within(screen.getByRole("dialog", { name: "Sign out on this device?" }));
const signOut = () => {
  fireEvent.click(sheet().getByRole("button", { name: "Sign out" }));
};
const signOutButton = async () => {
  fireEvent.click(screen.getByRole("link", { name: "Profile" }));
  fireEvent.click(await screen.findByRole("button", { name: "Sign out" }));
  signOut();
};
const says = (text: RegExp) => screen.findByText(text);
// The greeting comes once the learner's profile is read.
const shown = () => screen.findByText("Ana");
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

test("Home is named, and its heading has the focus", async () => {
  await home();
  await vi.waitFor(() => {
    expect(document.activeElement).toBe(
      screen.getByRole("heading", { level: 1 }),
    );
  });
  expect(document.title).toBe("Home · Learn Chinese");
});

test("signing out leads to the sign-in screen", async () => {
  await home();
  await shown();
  await signOutButton();
  await screen.findByLabelText("Email address");
});

test("signing out with unsent changes warns first", async () => {
  await home();
  await shown();
  shell.server.state.down = true;
  await act(() => setLevel(3));
  await signOutButton();
  await says(/1 change has not been saved/);
  await vi.waitFor(() => {
    expect(document.activeElement).toHaveTextContent("Stay signed in");
  });
  click("Stay signed in");
  expect(screen.queryByRole("dialog")).toBeNull();

  await act(() => setLevel(1));
  fireEvent.click(screen.getByRole("button", { name: "Sign out" }));
  signOut();
  await says(/2 changes have not been saved/);
  await later();
  click("Sign out and delete");
  await screen.findByLabelText("Email address");
});

test("a wipe that fails still signs out, here and on the server", async () => {
  await home();
  await shown();
  vi.spyOn(indexedDB, "deleteDatabase").mockImplementationOnce(() => {
    throw new Error("broken");
  });
  await signOutButton();
  await vi.waitFor(() => {
    expect(screen.queryByRole("button", { name: "Sign out" })).toBeNull();
  });
  await vi.waitFor(() => {
    expect(shell.server.ended).toContain(shell.me);
  });
});

test("a sign-out that cannot begin says so", async () => {
  await home();
  await shown();
  const { outbox } = await currentLearner();
  vi.spyOn(outbox, "unsent").mockRejectedValueOnce(new Error("broken"));
  await signOutButton();
  await says(/That did not work/);
});

test("each kind of refused change has its words", async () => {
  await home();
  await shown();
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
  await shown();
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

test("a refused mock is listed by its name", async () => {
  vi.stubEnv("VITE_API_URL", "https://api.test");
  await home();
  await shown();
  shell.server.state.apiError = { status: 422, code: "invalid" };
  const { outbox } = await currentLearner();
  const request = {
    id: crypto.randomUUID(),
    level: 2,
    length: "full",
    delivery: "paper",
    formId: "hsk2-full-1",
    answers: [],
  };
  await act(() =>
    outbox.add({ fn: "submit_mock", args: { p_request: request } }),
  );
  await says(/HSK 2 full mock/);
  screen.getByRole("heading", { name: "Changes that could not be saved" });
  expect(document.body).not.toHaveTextContent("Practice results");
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

test("a part that cannot be fetched asks for a reload", async () => {
  await home();
  await shown();
  preloadError();
  expect(screen.getByRole("alert")).toHaveTextContent(
    "A part of the app could not be loaded",
  );
});

test("Home greets the learner and shows the sections", async () => {
  await home();
  await shown();
  expect(screen.getByText("你好").closest("p")).toHaveTextContent(
    "你好，Ana · nǐ hǎo",
  );
  const sections = within(
    screen.getByRole("navigation", { name: "Sections" }),
  ).getAllByRole("listitem");
  expect(sections.map((item) => item.textContent)).toEqual([
    "写作 · xiězuòWriting写",
    "词汇 · cíhuìVocabulary词汇cíhuì",
    "听力 · tīnglìListening",
    "测试 · cèshìTest Me",
    "Talk To MeComing soon",
  ]);
  expect(
    screen.getAllByRole("link").map((link) => link.getAttribute("href")),
  ).toEqual(["/profile", "/writing", "/vocabulary", "/listening", "/test"]);
});

const talkIsADoor = () => {
  expect(screen.getByRole("link", { name: "Talk To Me" })).toHaveAttribute(
    "href",
    "/talk",
  );
  expect(screen.queryByText("Coming soon")).toBeNull();
};

test("Talk To Me is a door where the server has it open", async () => {
  localStorage.setItem("open-sections", '["talk"]');
  await home();
  await shown();
  talkIsADoor();
});

// Each with a server of its own: no earlier test has asked it.
test.each([
  ["has not answered", "quiet", () => new Promise<Response>(() => undefined)],
  ["cannot be reached", "down", () => Promise.reject(new TypeError("offline"))],
])(
  "Talk To Me is a plain door while the server %s",
  async (_, host, answer) => {
    const base = `https://${host}.test`;
    vi.stubEnv("VITE_API_URL", base);
    const real = fetch;
    const asked = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation((input, init) =>
        input === `${base}/health` ? answer() : real(input, init),
      );
    await home();
    await shown();
    await vi.waitFor(() => {
      expect(asked).toHaveBeenCalledWith(`${base}/health`, expect.anything());
    });
    await later();
    talkIsADoor();
  },
);

test("the Vocabulary tile opens the section", async () => {
  await home();
  await shown();
  fireEvent.click(screen.getByRole("link", { name: /Vocabulary/ }));
  await screen.findByRole("heading", { name: "Vocabulary" });
});

test("the Listening section has its address", async () => {
  history.replaceState(null, "", "/listening");
  await home();
  await screen.findByRole("heading", { name: "Listening" });
});

test("an address a section does not have leads Home", async () => {
  history.replaceState(null, "", "/vocabulary/nothing");
  await home();
  await shown();
  expect(location.pathname).toBe("/");
});

test("the profile opens from Home, and its Back returns", async () => {
  await home();
  await shown();
  fireEvent.click(screen.getByRole("link", { name: "Profile" }));
  await screen.findByRole("heading", { name: "Profile" });
  expect(location.pathname).toBe("/profile");
  click("Back");
  await screen.findByRole("heading", { name: "Learn Chinese" });
});
