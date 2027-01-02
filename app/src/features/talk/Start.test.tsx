// The start screen of Talk To Me (docs/talk-to-me.md §4.1).

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { expect, test, vi } from "vitest";
import { api } from "../../data/api";
import { signIn } from "../../data/fake-supabase";
import { openTalks, setTalk } from "../../data/functions";
import { forgetLearner } from "../../data/learner";
import { askAgain } from "../../data/open";
import { lockHint } from "../../lib/format";
import { onboarded, setUpShell } from "../../data/test-shell";
import { standInForDialog } from "../../ui/test-dialog";
import { talkRoutes } from "./routes";
import { tapTalk, wasTapped } from "./tap";
import { topicsOf } from "./topics";

vi.mock("./topics", async (original) => {
  const real = await original<{ topicsOf: (level: number) => unknown }>();
  return { ...real, topicsOf: vi.fn(real.topicsOf) };
});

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

const pressed = (name: string) =>
  screen.findByRole("button", { name, pressed: true });

test("English help once picked is kept at any level, and leaves with the learner", async () => {
  await open(1);
  click("Conversation settings");
  click("None");
  expect(await pressed("None")).toBeInTheDocument();
  expect(screen.getByText(/^Mandarin only\./)).toBeVisible();
  // As after a reload.
  cleanup();
  shell.restart();
  await open(3);
  click("Conversation settings");
  expect(await pressed("None")).toBeInTheDocument();

  cleanup();
  await act(() => forgetLearner());
  shell.me = `${shell.me}-next`;
  await open(1);
  click("Conversation settings");
  expect(await pressed("Guided")).toBeInTheDocument();
});

test("a pick the device refuses to keep holds while the screen does", async () => {
  await open(1);

  // eslint-disable-next-line @typescript-eslint/unbound-method -- called with its store, below
  const put = IDBObjectStore.prototype.put;
  vi.spyOn(IDBObjectStore.prototype, "put").mockImplementation(function (
    this: IDBObjectStore,
    ...args
  ) {
    if (args[1] === "talkHelp") throw new DOMException("full");
    return put.apply(this, args);
  });
  click("Conversation settings");
  click("None");
  click("Close");
  click("Conversation settings");
  expect(await pressed("None")).toBeInTheDocument();
});

test("the topics' Chinese is marked as Chinese", async () => {
  await open(1);
  click("Give me a topic");
  const [first] = await topicsOf(1);
  expect(await screen.findByText(first?.hanzi ?? "")).toHaveAttribute(
    "lang",
    "zh-CN",
  );
});

test("topics that cannot be loaded are said so", async () => {
  await open(1);
  vi.mocked(topicsOf).mockRejectedValueOnce(new Error("no file"));
  click("Give me a topic");
  expect(
    await screen.findByText("The topics could not be loaded."),
  ).toBeVisible();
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

test("with no answer it says so aloud, and keeps the focus over Try again", async () => {
  vi.stubEnv("VITE_API_URL", "https://silent.test/");
  // With no connection there is no server to wait for.
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
  const real = fetch;
  let asked = 0;
  vi.stubGlobal("fetch", (input: RequestInfo, init?: RequestInit) => {
    if (!new Request(input, init).url.endsWith("/health"))
      return real(input, init);
    asked += 1;
    return Promise.reject(new TypeError("Failed to fetch"));
  });
  await open(2, 3, []);
  localStorage.removeItem("open-sections");
  act(() => {
    askAgain();
  });
  const line = () => screen.getByRole("status");
  await vi.waitFor(() => {
    expect(line()).toHaveTextContent("Talk To Me needs a connection.");
  });
  const before = line();
  const tries = asked;
  const button = screen.getByRole("button", { name: "Try again" });
  button.focus();
  fireEvent.click(button);
  await vi.waitFor(() => {
    expect(asked).toBe(tries + 1);
    expect(screen.getByRole("button", { name: "Try again" })).toBeVisible();
  });
  // The same element all along, so that the second answer is heard.
  expect(screen.getByText("Talk To Me needs a connection.")).toBe(before);
  expect(before).toHaveFocus();
});

test("opening the screen sends the finish of a talk left open", async () => {
  const finish = vi
    .spyOn(api, "finishTalk")
    .mockResolvedValue({ feedback: null, reason: "too_short" });
  await open();
  await setTalk("left", { id: "left", at: 0, conversationId: null });
  cleanup();
  await open();
  await waitFor(async () => {
    expect(await openTalks()).toEqual([]);
  });
  expect(finish).toHaveBeenCalledWith("left", {
    conversationId: null,
    turns: [],
  });
});

test("each visit asks for a tap anew", async () => {
  tapTalk();
  await open();
  expect(wasTapped()).toBe(false);
});

test("a tap on Start or on a topic is what a talk begins with", async () => {
  await open();
  click("Start talking");
  expect(wasTapped()).toBe(true);
  cleanup();
  await open();
  click("Give me a topic");
  const sheet = within(screen.getByRole("dialog", { name: "Pick a topic" }));
  const links = await sheet.findAllByRole("link");
  fireEvent.click(links[0] as HTMLElement);
  expect(wasTapped()).toBe(true);
});

test("with no network a tap starts nothing, and says why until it is back", async () => {
  const where = await open();
  const off = vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
  const said = () =>
    screen.queryByText("Voice chat needs an internet connection.");
  click("Start talking");
  await act(async () => {});
  expect(where()).toBe("/talk");
  expect(said()).not.toBeNull();
  expect(wasTapped()).toBe(false);
  off.mockReturnValue(true);
  act(() => {
    window.dispatchEvent(new Event("online"));
  });
  expect(said()).toBeNull();
  const starting = screen.getByRole("button", { name: "Start talking" });
  expect(document.activeElement).toBe(starting);
  off.mockReturnValue(false);
  click("Give me a topic");
  const sheet = within(screen.getByRole("dialog", { name: "Pick a topic" }));
  const [topic] = await sheet.findAllByRole("link");
  fireEvent.click(topic as HTMLElement);
  await act(async () => {});
  expect(where()).toBe("/talk");
  expect(wasTapped()).toBe(false);
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(said()).not.toBeNull();
  // The topic tapped is gone with its sheet: the button that opened it has it.
  off.mockReturnValue(true);
  act(() => {
    window.dispatchEvent(new Event("online"));
  });
  expect(document.activeElement).toBe(
    screen.getByRole("button", { name: "Give me a topic" }),
  );
  off.mockRestore();
});
