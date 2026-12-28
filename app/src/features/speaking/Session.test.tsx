// One practice of HSK Speaking, its three parts in a row
// (docs/test-me-speaking.md §1, §2).

import { act, fireEvent, render, screen } from "@testing-library/react";
import { StrictMode } from "react";
import { BrowserRouter, Route, Routes } from "react-router";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { ApiError } from "../../data/api";
import { button, fakeMedia } from "../../lib/test-media";
import {
  answers,
  secondTap,
  startFakes,
  stopFakes,
  type FakeMicrophone,
  wait,
} from "./fake-microphone";
import { press, say, SET } from "./fake-practice";
import { standInForDialog } from "../../ui/test-dialog";
import { Session, type Attempt } from "./Session";
import type { Send } from "./useRecording";

let media: ReturnType<typeof fakeMedia>;
let mic: FakeMicrophone;
beforeEach(() => {
  mic = startFakes();
  media = fakeMedia();
  standInForDialog();
  window.history.replaceState({ idx: 0 }, "", "/test/speaking");
});
afterEach(() => {
  vi.restoreAllMocks();
  stopFakes();
});

const open = (send: Send = answers()) => {
  const feedback = vi.fn((attempt: Attempt) => (
    <p>Feedback on {attempt.answers.length}</p>
  ));
  render(
    <BrowserRouter>
      <Routes>
        <Route
          path="/test/speaking"
          element={<Session set={SET} send={send} feedback={feedback} />}
        />
        <Route path="*" element={<p>Left</p>} />
      </Routes>
    </BrowserRouter>,
  );
  return feedback;
};
const says = (text: string) => screen.queryByText(text) !== null;
// docs/test-me-speaking.md §1: which part of three is heard, and the header
// names it.
const step = () => screen.queryByText(/^Part \d of 3$/)?.textContent ?? null;
const heading = () => screen.getByRole("heading", { level: 1 }).textContent;
// Which of the bar's three steps are filled.
const bar = () =>
  Array.from(document.querySelectorAll("span[aria-hidden]"), (one) =>
    one.hasAttribute("data-reached"),
  );
const back = async () => {
  await act(async () => {
    window.history.back();
    await vi.advanceTimersByTimeAsync(50);
  });
};
// A dangerous answer takes only a press made once it could be read.
const leaveIt = async () => {
  await wait(1);
  fireEvent.pointerDown(button("Leave"));
  await press("Leave");
};
// Parts 1 and 2 with nothing answered.
const skipToPartThree = async () => {
  await say(media);
  await press("Skip this sentence");
  fireEvent.error(screen.getByRole("img"));
  await press("Skip this picture");
};
const sentence = async () => {
  await say(media);
  await press("Finish part 1");
};
const picture = async () => {
  fireEvent.load(screen.getByRole("img"));
  await press("Start recording");
  await wait(1);
  await press("Done");
  await press("Finish part 2");
};
const question = async () => {
  await press("Start answer");
  await wait(1);
  await press("Done");
  await press("Finish part 3");
};

test("the three parts follow, and their answers go to the feedback", async () => {
  const feedback = open();
  expect(says("Reloading the page loses this practice.")).toBe(true);
  expect(
    says(
      "Three parts: listen and repeat, describe a picture, answer questions.",
    ),
  ).toBe(true);
  expect(says("You speak into the microphone.")).toBe(true);
  expect(says("About 15 minutes.")).toBe(true);
  expect(step()).toBeNull();
  // The second tap of a double tap starts nothing.
  await secondTap("Start");
  expect(step()).toBeNull();
  await press("Start");
  expect(step()).toBe("Part 1 of 3");
  expect(heading()).toBe("Listen & repeat");
  expect(bar()).toEqual([true, false, false]);
  await sentence();
  expect(step()).toBe("Part 2 of 3");
  expect(heading()).toBe("Describe a picture");
  expect(bar()).toEqual([true, true, false]);
  await picture();
  expect(step()).toBe("Part 3 of 3");
  expect(heading()).toBe("Answer questions");
  expect(bar()).toEqual([true, true, true]);
  await question();
  expect(says("Feedback on 3")).toBe(true);
  expect(feedback.mock.lastCall?.[0]).toMatchObject({
    level: 3,
    setId: "set",
    answers: ["set/S1/1", "set/S2/1", "set/S3/1"].map((itemId) => ({
      itemId,
      text: "好",
      uncertain: [],
    })),
  });
  // The practice is over: Back is not held any more.
  expect(window.history.state).not.toHaveProperty("speaking");
});

test("skipped and unsent answers do not stop it; nothing gives no feedback", async () => {
  const feedback = open(answers().mockRejectedValue(new Error("offline")));
  await press("Start");
  await skipToPartThree();
  await press("Start answer");
  await wait(1);
  await press("Done");
  await press("Skip this question");
  expect(
    says("No answer was recorded, so there is nothing to give feedback on."),
  ).toBe(true);
  expect(document.activeElement?.textContent).toContain(
    "No answer was recorded",
  );
  expect(feedback).not.toHaveBeenCalled();
  await press("Back to Test Me");
  expect(says("Left")).toBe(true);
});

test.each([
  ["has no recorder", undefined],
  ["records no WebM, as Safari before 18.4", { isTypeSupported: () => false }],
])(
  "a browser that %s is told so before it starts, with a way back",
  async (_, recorder) => {
    vi.stubGlobal("MediaRecorder", recorder);
    open();
    expect(
      says(
        "This browser cannot record for HSK Speaking. On an iPhone or iPad, update to iOS 18.4 or later. Elsewhere, try another browser.",
      ),
    ).toBe(true);
    expect(screen.queryByRole("button", { name: "Start" })).toBeNull();
    expect(media.played).toEqual([]);
    // The button under the words, beside the header's arrow.
    fireEvent.click(screen.getByText("Back to Test Me"));
    await wait(0.1);
    expect(says("Left")).toBe(true);
  },
);

test.each([
  [1, "Feedback on 1"],
  [0, "Today's limit for HSK Speaking is used up, and no answer was recorded."],
])(
  "the day's limit after %i answers ends the practice with them",
  async (before, then) => {
    const send = answers();
    if (!before) send.mockRejectedValue(new ApiError("cap_reached"));
    const feedback = open(send);
    await press("Start");
    if (before) {
      await sentence();
      send.mockRejectedValue(new ApiError("cap_reached"));
      fireEvent.load(screen.getByRole("img"));
      await press("Start recording");
      await wait(1);
      await press("Done");
    } else await say(media);
    await press("Finish practice");
    expect(says(then)).toBe(true);
    // The feedback is told that the limit ended it.
    if (before)
      expect(feedback.mock.lastCall?.[0]).toMatchObject({ capped: true });
  },
);

// The practice with the hub behind it, as in the app.
const fromHub = () => {
  window.history.replaceState({ idx: 0 }, "", "/test");
  window.history.pushState({ idx: 1 }, "", "/test/speaking");
};
const asked = () => says("Your answers will be lost.");
const state = () => window.history.state as { idx: number; speaking?: true };

const forward = async () => {
  await act(async () => {
    window.history.forward();
    await vi.advanceTimersByTimeAsync(50);
  });
};
const escape = async () => {
  fireEvent(
    screen.getByRole("dialog"),
    new Event("cancel", { cancelable: true }),
  );
  await wait(0.05);
};

test("Back asks; Cancel stays, and Back asks again", async () => {
  fromHub();
  open();
  await press("Start");
  expect(state()).toEqual({ idx: 1, speaking: true });
  const entries = history.length;
  // Nothing is added to the history but by a tap.
  const pushed = vi.spyOn(window.history, "pushState");
  await back();
  expect(asked()).toBe(true);
  expect(pushed).not.toHaveBeenCalled();
  await press("Cancel");
  expect(asked()).toBe(false);
  expect(step()).toBe("Part 1 of 3");
  expect(heading()).toBe("Listen & repeat");
  expect(history.length).toBe(entries);
  await back();
  expect(asked()).toBe(true);
});

test("Back with the question open leaves to the hub", async () => {
  fromHub();
  open();
  await press("Start");
  await back();
  await back();
  expect(says("Left")).toBe(true);
  expect(location.pathname).toBe("/test");
});

// The router takes the screen away before this listener is called. Should it
// not have yet, the step it took is the only one.
test("a Back that went to another address takes no second step", async () => {
  window.history.replaceState({ idx: 0 }, "", "/");
  window.history.pushState({ idx: 1 }, "", "/test");
  window.history.pushState({ idx: 2 }, "", "/test/speaking");
  // No routes: the practice stays on screen at any address.
  render(
    <BrowserRouter>
      <Session set={SET} send={answers()} feedback={() => null} />
    </BrowserRouter>,
  );
  await press("Start");
  // The router steps back with go(), which only the practice would call here.
  const steps = vi.spyOn(window.history, "go");
  await back();
  await back();
  expect(location.pathname).toBe("/test");
  expect(steps).not.toHaveBeenCalled();
});

test("so does Back when the arrow opened it", async () => {
  fromHub();
  open();
  await press("Start");
  await press("Back to Test Me");
  await back();
  expect(says("Left")).toBe(true);
  expect(location.pathname).toBe("/test");
});

test("Escape adds no entry: the next Back goes to the hub", async () => {
  fromHub();
  open();
  await press("Start");
  await back();
  const pushed = vi.spyOn(window.history, "pushState");
  await escape();
  expect(asked()).toBe(false);
  expect(pushed).not.toHaveBeenCalled();
  await back();
  expect(says("Left")).toBe(true);
  expect(location.pathname).toBe("/test");
});

test("Cancel after the arrow adds no second entry", async () => {
  fromHub();
  open();
  await press("Start");
  const pushed = vi.spyOn(window.history, "pushState");
  await press("Back to Test Me");
  await press("Cancel");
  expect(pushed).not.toHaveBeenCalled();
});

test("Forward onto the entry is no Back", async () => {
  fromHub();
  open();
  await press("Start");
  await back();
  await forward();
  expect(asked()).toBe(true);
  expect(state()).toEqual({ idx: 1, speaking: true });
});

test("opened at its own address, Back still ends at the hub", async () => {
  open();
  await press("Start");
  await back();
  expect(asked()).toBe(true);
  await back();
  expect(says("Left")).toBe(true);
  expect(location.pathname + location.search).toBe("/test?tab=speaking");
});

test("in StrictMode an extra entry is stepped off once", async () => {
  fromHub();
  window.history.pushState({ idx: 1, speaking: true }, "");
  const stepped = vi.spyOn(window.history, "back");
  render(
    <StrictMode>
      <BrowserRouter>
        <Session set={SET} send={answers()} feedback={() => null} />
      </BrowserRouter>
    </StrictMode>,
  );
  await wait(0.05);
  expect(stepped).toHaveBeenCalledOnce();
});

test("a sentence held by the question can be recorded again", async () => {
  open();
  await press("Start");
  await press("Play sentence");
  await press("Back to Test Me");
  media.end();
  await wait(1);
  await press("Cancel");
  mic.take();
  await wait(0.05);
  await press("Record again");
  expect(button("Done")).toBeDefined();
});

test("the header's arrow asks too, and Leave leaves", async () => {
  fromHub();
  open();
  await press("Start");
  await press("Back to Test Me");
  expect(asked()).toBe(true);
  // A press made before the question could be read is not taken.
  await press("Leave");
  expect(asked()).toBe(true);
  await leaveIt();
  expect(says("Left")).toBe(true);
  expect(location.pathname).toBe("/test");
});

test("before it begins, Back leaves without a question", async () => {
  fromHub();
  open();
  await back();
  expect(says("Left")).toBe(true);
});

test("an entry left by a reload or Forward is stepped off", async () => {
  fromHub();
  window.history.pushState({ idx: 1, speaking: true }, "");
  open();
  await wait(0.05);
  expect(state()).toEqual({ idx: 1 });
  await forward();
  expect(state()).toEqual({ idx: 1 });
});

test("once a practice has ended, Back is not held", async () => {
  fromHub();
  open();
  await press("Start");
  await sentence();
  await picture();
  await question();
  expect(state()).toEqual({ idx: 1 });
  await back();
  expect(says("Left")).toBe(true);
});

test("a sentence that ends behind the question waits for a tap", async () => {
  open();
  await press("Start");
  await press("Play sentence");
  await press("Back to Test Me");
  media.end();
  await wait(2);
  expect(screen.queryByRole("button", { name: "Done" })).toBeNull();
  await press("Cancel");
  await wait(2);
  expect(screen.queryByRole("button", { name: "Done" })).toBeNull();
  await press("Start answer");
  await wait(1);
  await press("Done");
  expect(button("Finish part 1")).toBeDefined();
});

test("a recording that ends behind the question is kept, not sent", async () => {
  const send = answers();
  open(send);
  await press("Start");
  await press("Play sentence");
  media.end();
  await wait(1);
  await press("Back to Test Me");
  await wait(10);
  expect(send).not.toHaveBeenCalled();
  await press("Cancel");
  expect(says("Recording ended while you were deciding.")).toBe(true);
  await press("Send it anyway");
  expect(send).toHaveBeenCalledOnce();
});

test("time to prepare that runs out behind the question starts nothing", async () => {
  open(answers().mockRejectedValue(new Error("offline")));
  await press("Start");
  await skipToPartThree();
  await press("Back to Test Me");
  await wait(181);
  await press("Cancel");
  expect(says("Time to answer.")).toBe(true);
  expect(button("Start answer")).toBeDefined();
  expect(screen.queryByRole("button", { name: "Done" })).toBeNull();
});

const NOT_SENT = "Your answer was not sent.";

test("a sending that takes long says so, and can be given up", async () => {
  let given: AbortSignal | undefined;
  open(
    vi.fn<Send>((_, signal) => {
      given = signal;
      return new Promise<never>(() => {});
    }),
  );
  await press("Start");
  await say(media);
  await wait(14);
  expect(says("This is taking a while.")).toBe(false);
  await wait(2);
  expect(document.activeElement?.textContent).toBe("This is taking a while.");
  await press("Cancel");
  expect(given?.aborted).toBe(true);
  expect(says(NOT_SENT)).toBe(true);
  for (const name of ["Send again", "Record again", "Skip this sentence"])
    expect(button(name)).toBeDefined();
  // Sent again, it is given its own 15 seconds.
  await press("Send again");
  expect(says("This is taking a while.")).toBe(false);
});

test.each([
  [
    "offline",
    false,
    new ApiError("provider_unavailable"),
    "You are offline. Your answer is still here: send it when you are connected again.",
  ],
  [
    "signed out",
    true,
    new ApiError("not_signed_in"),
    "Please sign in again. Your answer was not sent.",
  ],
])("an answer not sent when %s says so", async (_, online, error, text) => {
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(online);
  open(answers().mockRejectedValue(error));
  await press("Start");
  await say(media);
  expect(says(text)).toBe(true);
  expect(button("Send again")).toBeDefined();
});

test("a reply that comes after Cancel changes nothing", async () => {
  let reply: (heard: { text: string; uncertain: string[] }) => void = vi.fn();
  open(
    vi.fn<Send>(
      () =>
        new Promise((resolve) => {
          reply = resolve;
        }),
    ),
  );
  await press("Start");
  await say(media);
  await wait(16);
  await press("Cancel");
  await act(async () => {
    reply({ text: "好", uncertain: [] });
    await vi.advanceTimersByTimeAsync(50);
  });
  expect(says(NOT_SENT)).toBe(true);
  expect(says("Answer sent")).toBe(false);
});

test("closed before the first answer, it says so", async () => {
  const send = answers();
  send.mockRejectedValue(new ApiError("not_available"));
  const feedback = open(send);
  await press("Start");
  await say(media);
  await press("Finish practice");
  expect(
    says("HSK Speaking is not available now, and no answer was recorded."),
  ).toBe(true);
  expect(feedback).not.toHaveBeenCalled();
});
