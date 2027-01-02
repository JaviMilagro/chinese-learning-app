// The profile: docs/account.md §3.4 and §8.

import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { BrowserRouter, useRoutes } from "react-router";
import { beforeEach, expect, test, vi, afterEach } from "vitest";
import { signIn } from "../../data/fake-supabase";
import { currentLearner } from "../../data/learner";
import {
  confirmKnown,
  putReviews,
  setLevel,
  submitMock,
} from "../../data/functions";
import type { ResultRow } from "../../data/results";
import type { MockRequest } from "../../lib/api-types";
import { onboarded, setUpShell } from "../../data/test-shell";
import { addToReview, NEW_STATE } from "../../lib/srs";
import { wordsOfLevel } from "../../lib/words";
import { Unsaved } from "../../lib/unsaved";
import { standInForDialog } from "../../ui/test-dialog";
import { profileRoutes } from "./profileRoutes";
import { button, click, connection, later } from "./testing";

const account = vi.hoisted(() => ({
  method: "email",
  // Each name the screen asked to have saved.
  sent: [] as string[],
  signOuts: 0,
}));
vi.mock("../../data/account", async (actual) => {
  const real = await actual<typeof import("../../data/account")>();
  return {
    ...real,
    useAuthUser: () => ({ givenName: "", method: account.method }),
    saveName: (name: string) => {
      account.sent.push(name);
      return real.saveName(name);
    },
    signOut: () => {
      account.signOuts += 1;
      return real.signOut();
    },
  };
});

// The levels the app has a mock paper of, whatever the repository holds.
const papers = vi.hoisted(() => ({ levels: [] as number[] }));
vi.mock("../../lib/mocks", async (actual) => ({
  ...(await actual<typeof import("../../lib/mocks")>()),
  hasMock: (level: number) => papers.levels.includes(level),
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
  account.sent = [];
  account.signOuts = 0;
  papers.levels = [1, 2, 3];
});

const Screens = () =>
  useRoutes([
    ...profileRoutes,
    { path: "/", element: <h1>Home</h1> },
    { path: "/test", element: <h1>Test Me</h1> },
    { path: "/test/mock/:length", element: <h1>Mock</h1> },
  ]);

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

test("a learner who came with a password is told so", async () => {
  account.method = "password";
  await open();
  expect(screen.getByText("Signed in with password")).toBeInTheDocument();
});

// docs/account.md §3.4: the mock is spoken of only where there is a paper.
test("with no paper of the level there is no mock line, bar or pass mark", async () => {
  papers.levels = [1, 2];
  await open({ hsk_level: 3, highest_unlocked_level: 3 });
  expect(level()).toHaveTextContent("HSK 3 993 words");
  expect(level()).not.toHaveTextContent(/mock|Pass/);
});

// The rule of the next level is not the mock line: it stays without a paper.
test.each([1, 2])(
  "with no paper, HSK %i still says how the next level opens",
  async (at) => {
    papers.levels = [];
    await open({ hsk_level: at, highest_unlocked_level: at });
    expect(level()).not.toHaveTextContent(/taken yet|Pass ≥/);
    click("View breakdown");
    expect(level()).toHaveTextContent(`mock to unlock HSK ${String(at + 1)}`);
  },
);

// docs/account.md §8: no mock taken yet. No score is made up.
test("with no mock there is no score, only the pass line", async () => {
  await open({ hsk_level: 1, highest_unlocked_level: 1 });
  expect(level()).toHaveTextContent("HSK 1 300 words");
  expect(level()).toHaveTextContent("No HSK 1 mock taken yet");
  expect(level()).toHaveTextContent("Pass ≥ 120");
  // 120 of 200 marked on the bar.
  expect(level().querySelector('[style="left: 60%;"]')).not.toBeNull();
  expect(level()).not.toHaveTextContent("Estimated");
});

// docs/account.md §2: the mock is that of the highest unlocked level.
test("moved down, the mock named is still the highest one", async () => {
  await open({ hsk_level: 1, highest_unlocked_level: 2 });
  expect(level()).toHaveTextContent("No HSK 2 mock taken yet");
  expect(level()).toHaveTextContent("Pass ≥ 180");
});

test("above the content, HSK 4 is next, with its pass kept and no mock", async () => {
  await open({ hsk_level: 3, highest_unlocked_level: 4 });
  expect(level()).toHaveTextContent("No HSK 3 mock taken yet");
  click("View breakdown");
  expect(level()).toHaveTextContent("Next level: HSK 4 (");
  expect(level()).toHaveTextContent(
    "Your pass is kept. HSK 4 opens when its lessons arrive.",
  );
  expect(level()).not.toHaveTextContent(/HSK 4 mock|HSK 5/);
  expect(
    screen.getByRole("link", { name: "Preview HSK 4" }),
  ).toBeInTheDocument();
});

test("at HSK 3 without its pass, HSK 4 is only coming later", async () => {
  await open({ hsk_level: 3, highest_unlocked_level: 3 });
  click("View breakdown");
  expect(level()).toHaveTextContent("Next level: HSK 4 (");
  expect(level()).toHaveTextContent("Coming later");
  expect(level()).not.toHaveTextContent("kept");
});

const mockRow = (of: Partial<ResultRow>): ResultRow => ({
  id: "00000000-0000-4000-8000-000000000001",
  mode: "mock",
  level: 1,
  status: "final",
  created_at: "2026-12-01T10:00:00Z",
  total_items: 40,
  correct_items: 30,
  missed: [],
  skills: null,
  asked: null,
  length: "full",
  delivery: "computer",
  form_id: "hsk1-full-1",
  sections: [
    { id: "L", score: 80 },
    { id: "R", score: 55 },
  ],
  parts: [],
  total: 135,
  passed: true,
  band: null,
  ...of,
});

const keepSession = (session: object) =>
  act(async () => {
    await (await currentLearner()).setExam(JSON.stringify(session));
  });

const keep = (...rows: ResultRow[]) => {
  for (const row of rows) shell.server.results(shell.me).set(row.id, row);
};

test("the newest mock of any level, with its sections in the breakdown", async () => {
  keep(
    mockRow({}),
    mockRow({
      id: "00000000-0000-4000-8000-000000000002",
      level: 2,
      created_at: "2026-12-02T10:00:00Z",
      form_id: "hsk2-full-1",
      total: 100,
      passed: false,
    }),
  );
  await open({ hsk_level: 1, highest_unlocked_level: 3 });
  await vi.waitFor(() => {
    expect(level()).toHaveTextContent("Last HSK 2 mock100 / 300");
  });
  click("View breakdown");
  const scores = within(level()).getByRole("list", {
    name: "Last HSK 2 mock by section",
  });
  expect(
    within(scores)
      .getAllByRole("listitem")
      .map((one) => one.textContent),
  ).toEqual(["Listening 80 / 100", "Reading 55 / 100"]);
  expect(within(scores).getByText("80 / 100")).toHaveStyle({
    "--tone-text": "#1F7A55",
  });
  expect(within(scores).getByText("55 / 100")).toHaveStyle({
    "--tone-text": "#A8451B",
  });
});

// One still to be sent is newer than every result read.
test("a mock of another level still to be sent is the last one", async () => {
  keep(mockRow({}));
  await open({ hsk_level: 1, highest_unlocked_level: 2 });
  await vi.waitFor(() => {
    expect(level()).toHaveTextContent("Last HSK 1 mock135 / 200");
  });
  shell.server.state.down = true;
  await act(() =>
    submitMock({
      id: "00000000-0000-4000-8000-000000000009",
      level: 2,
      formId: "hsk2-full-1",
    } as MockRequest),
  );
  expect(level()).toHaveTextContent("Last HSK 2 mockNot sent yet");
  expect(level()).not.toHaveTextContent("135");
  click("View breakdown");
  expect(within(level()).queryByRole("list")).toBeNull();
});

test("Take mock leads to the mock choice", async () => {
  await open({ hsk_level: 2, highest_unlocked_level: 2 });
  expect(level()).not.toHaveTextContent("switches");
  const { outbox } = await currentLearner();
  // What the press queues, which is queued before the screen moves on.
  const queued = vi.spyOn(outbox, "addOrSend");
  expect(button("Take HSK 2 mock")).not.toHaveAttribute("aria-describedby");
  click("Take HSK 2 mock");
  await screen.findByRole("heading", { name: "Test Me" });
  expect(location.pathname + location.search).toBe("/test?tab=mock");
  expect(queued).not.toHaveBeenCalled();
});

test("moved down, it says it switches, and does so once", async () => {
  await open({ hsk_level: 1, highest_unlocked_level: 2 });
  expect(level()).toHaveTextContent("This switches you to HSK 2.");
  expect(button("Take HSK 2 mock")).toHaveAccessibleDescription(
    "This switches you to HSK 2.",
  );
  const entries = history.length;
  click("Take HSK 2 mock");
  click("Take HSK 2 mock");
  await screen.findByRole("heading", { name: "Test Me" });
  expect(history.length).toBe(entries + 1);
  await vi.waitFor(() => {
    expect(shell.server.profiles.get(shell.me)?.hsk_level).toBe(2);
  });
});

test("a switch that cannot be kept says so, and can be tried again", async () => {
  await open({ hsk_level: 1, highest_unlocked_level: 2 });
  const { outbox } = await currentLearner();
  vi.spyOn(outbox, "addOrSend").mockRejectedValueOnce(new Error("full"));
  click("Take HSK 2 mock");
  await screen.findByText("That did not work. Please try again.");
  click("Take HSK 2 mock");
  await screen.findByRole("heading", { name: "Test Me" });
});

test("a switch that could not be saved anywhere is not said twice", async () => {
  await open({ hsk_level: 1, highest_unlocked_level: 2 });
  const { outbox } = await currentLearner();
  vi.spyOn(outbox, "addOrSend").mockRejectedValueOnce(new Unsaved());
  await act(async () => {
    click("Take HSK 2 mock");
    await Promise.resolve();
  });
  await act(async () => {
    await currentLearner();
  });
  expect(screen.queryByText("That did not work. Please try again.")).toBeNull();
});

const RESULT = "00000000-0000-4000-8000-000000000001";

test.each([
  ["hsk1-mini-1", "Continue HSK 1 mini mock", "/test/mock/mini"],
  ["hsk2-full-1", "Continue HSK 2 full mock", "/test/mock/full"],
])(
  "with %s under way it is continued, and nothing is switched",
  async (formId, name, address) => {
    await open({ hsk_level: 1, highest_unlocked_level: 3 });
    await keepSession({ formId, resultId: RESULT });
    expect(level()).not.toHaveTextContent(/switches|Take HSK/);
    const { outbox } = await currentLearner();
    const queued = vi.spyOn(outbox, "addOrSend");
    // The second click of a double click opens nothing.
    fireEvent.click(button(name), { detail: 2 });
    expect(location.pathname).toBe("/profile");
    click(name);
    expect(location.pathname).toBe(address);
    // A switch is queued only once the learner has answered for.
    await act(async () => {
      await currentLearner();
    });
    expect(queued).not.toHaveBeenCalled();
  },
);

test.each([
  ["a paper the app does not have", { formId: "hsk9-full-1" }],
  ["a mock that was handed in", { formId: "hsk1-full-1" }],
])("a kept copy of %s is none under way", async (_, session) => {
  keep(mockRow({ id: RESULT }));
  await open({ hsk_level: 2, highest_unlocked_level: 2 });
  await vi.waitFor(() => {
    expect(level()).toHaveTextContent("Last HSK 1 mock");
  });
  await keepSession({ resultId: RESULT, ...session });
  expect(button("Take HSK 2 mock")).toBeInTheDocument();
});

test("with no paper there is no mock button", async () => {
  papers.levels = [];
  await open({ hsk_level: 1, highest_unlocked_level: 1 });
  expect(screen.queryByRole("button", { name: /mock/ })).toBeNull();
});

// docs/account.md §3.4: words started, up to the level, of the word cards.
test("the breakdown counts the words started and names the next rule", async () => {
  // Moved down, with words up to HSK 2 open.
  await open({ hsk_level: 2, highest_unlocked_level: 2 });
  const [first, second] = await wordsOfLevel(1);
  const [third] = await wordsOfLevel(3);
  if (!first || !second || !third) throw new Error("no words");
  await act(() => setLevel(2));
  await act(() =>
    putReviews(
      [first, second].map((word, i) => ({
        kind: "word" as const,
        itemKey: word.id,
        level: 1,
        ...addToReview(NEW_STATE, new Date()),
        // The second is mastered: started all the same.
        ...(i === 1 && {
          reps: 6,
          intervalDays: 60,
          lastRating: "good" as const,
          dueAt: "2100-01-01T00:00:00.000Z",
        }),
      })),
    ),
  );
  click("View breakdown");
  await vi.waitFor(() => {
    expect(level()).toHaveTextContent("Vocabulary started2 / 497");
  });
  expect(level()).toHaveTextContent("Next level: HSK 3 (993 words)");
  expect(level()).toHaveTextContent(
    "Score 180 / 300 on the HSK 2 mock to unlock HSK 3",
  );
});

test("moved down, the next level is the one above the highest", async () => {
  await open({ hsk_level: 1, highest_unlocked_level: 2 });
  click("View breakdown");
  expect(level()).toHaveTextContent("Next to unlock: HSK 3 (993 words)");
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
  // The field is told too.
  const field = screen.getByLabelText("Display name", { exact: false });
  expect(field).toHaveAttribute("aria-invalid", "true");
  expect(field).toHaveAccessibleDescription(/Enter 1–40 characters/);
  type(" Bea ");
  click("Save name");
  await screen.findByText("Bea");
  expect(shell.server.profiles.get(shell.me)?.display_name).toBe("Bea");
  await vi.waitFor(() => {
    expect(document.activeElement).toBe(button("Edit name"));
  });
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
  expect(button("Saving…")).toHaveAttribute("aria-disabled", "true");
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
  expect(account.sent).toEqual([]);
});

test("while a name is saved it says so, and cannot be called back", async () => {
  await open();
  click("Edit name");
  type("Bea");
  click("Save name");
  expect(screen.getByRole("status")).toHaveTextContent("Saving your name");
  expect(button("Saving…")).toHaveAttribute("aria-disabled", "true");
  expect(button("Cancel")).toBeDisabled();
  click("Saving…");
  await screen.findByText("Bea");
  expect(account.sent).toEqual(["Bea"]);
});

// docs/account.md §8: a pasted name, and one too long.
test("a tab counts as a space, and a long name is kept but not sent", async () => {
  await open();
  click("Edit name");
  const long = "👨‍👩‍👧‍👦".repeat(6);
  type(long);
  expect(screen.getByLabelText("Display name")).toHaveValue(long);
  click("Save name");
  expect(screen.getByRole("alert")).toHaveTextContent("Enter 1–40 characters");
  // Typing takes the message away, also while the name is still too long.
  type(`${long}a`);
  expect(screen.queryByRole("alert")).toBeNull();
  type("Ana\tMaría");
  click("Save name");
  await screen.findByText("Ana María");
  expect(account.sent).toEqual(["Ana María"]);
});

test("on arrival the focus is on the heading, not on Edit", async () => {
  await open();
  expect(document.activeElement).toBe(
    screen.getByRole("heading", { level: 1 }),
  );
});

// docs/account.md §9, decision 8: the approved words, typed again on purpose. A
// change to them is a change of a promise.
test("the privacy sheet says the approved words, all five parts", async () => {
  await open();
  click("Privacy & stored data");
  const sheet = screen.getByRole("dialog", { name: "Privacy & stored data" });
  expect(
    within(sheet)
      .getAllByRole("listitem")
      .map((item) => item.textContent),
  ).toEqual([
    "Account: Your display name, HSK level and study progress. Our sign-in provider, Supabase, keeps your email address and, if you use Google, the name and picture Google sends. Google and email links with the same verified email share one account.",
    "Voice: The app never stores microphone audio. Talk To Me transcripts and their feedback are deleted after 7 days.",
    "AI services: When you use Talk To Me, HSK Speaking or AI feedback, what you say or write is processed by AI services. Anthropic keeps requests to its AI model for 30 days, or up to 2 years if its safety checks flag them. ElevenLabs, which provides the voice, also keeps a copy for a while.",
    "This device: A copy of your progress is kept on this device and removed when you sign out.",
    "Delete: Delete account in your profile permanently removes your account and learning data from our database. AI services delete their copies on their own schedule.",
  ]);
  fireEvent.click(within(sheet).getByRole("button", { name: "Done" }));
  expect(screen.queryByRole("dialog")).toBeNull();
});

// docs/contracts/content.md, Serving.
test("the three credits, each with its licence", async () => {
  await open();
  click("Credits");
  const sheet = screen.getByRole("dialog", { name: "Credits" });
  for (const whose of [
    "© Mani",
    "CC-CEDICT",
    "hanzi-writer-data",
    "Make Me a Hanzi",
  ])
    expect(sheet).toHaveTextContent(whose);
  for (const licence of [
    "CC BY-SA 4.0",
    "Arphic Public License",
    "LGPL v3 or later",
  ])
    expect(within(sheet).getByRole("link", { name: licence })).toHaveAttribute(
      "target",
      "_blank",
    );
  // The packages' notices, a file the build makes.
  expect(
    within(sheet).getByRole("link", { name: "Software licences" }),
  ).toHaveAttribute("href", "/licenses/packages.html");
  click("Close");
  expect(screen.queryByRole("dialog")).toBeNull();
});

const askToSignOut = () => {
  click("Sign out");
  return within(
    screen.getByRole("dialog", { name: "Sign out on this device?" }),
  );
};

test("the sheet asks, and Stay signed in closes it", async () => {
  await open();
  const sheet = askToSignOut();
  expect(sheet.getByText(/stay safely in your account/)).toBeInTheDocument();
  fireEvent.click(sheet.getByRole("button", { name: "Stay signed in" }));
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(shell.server.ended).not.toContain(shell.me);
});

// docs/contracts/app.md, Offline: unsent changes are warned about first.
test("signing out from the sheet warns, then ends the session", async () => {
  await open();
  shell.server.state.down = true;
  await act(() => setLevel(3));
  const sheet = askToSignOut();
  fireEvent.click(sheet.getByRole("button", { name: "Sign out" }));
  await sheet.findByText(/1 change has not been saved/);
  // Not true of what is about to be deleted.
  expect(sheet.queryByText(/stay safely/)).toBeNull();
  const remove = sheet.getByRole("button", { name: "Sign out and delete" });
  // A press that comes before the warning could be read answers nothing.
  fireEvent.click(remove);
  expect(account.signOuts).toBe(0);
  await later();
  fireEvent.click(remove);
  await vi.waitFor(() => {
    expect(shell.server.ended).toContain(shell.me);
  });
});

// docs/vocabulary.md 5.1: what "Words I know" still holds is not lost.
test("signing out stores a screen of Words I know first", async () => {
  await open();
  shell.server.state.down = true;
  const words = await wordsOfLevel(2);
  await act(() => confirmKnown(2, words.slice(0, 10), new Set()));
  const sheet = askToSignOut();
  fireEvent.click(sheet.getByRole("button", { name: "Sign out" }));
  await sheet.findByText(/1 change has not been saved/);
});

test("Back leads Home when the app was opened here", async () => {
  await open();
  click("Back");
  await screen.findByRole("heading", { name: "Home" });
});
