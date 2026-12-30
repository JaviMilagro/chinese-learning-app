// The controls of a clip: docs/listening.md §2, §3, §4.3, §8.

import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { SLOW_RATE } from "../lib/audio";
import { AudioPlayer } from "./AudioPlayer";
import { button, fakeMedia, tap } from "../lib/test-media";
import { useClipPlayer } from "./useClipPlayer";
import { EXAM_GAP_SEC, EXAM_QUESTION_LEAD_SEC } from "./useExamPlayback";

let media: ReturnType<typeof fakeMedia>;
beforeEach(() => {
  media = fakeMedia();
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const LINES = [
  { startSec: 0, endSec: 3, bars: [10, 20] },
  { startSec: 3, endSec: 6, bars: [10, 20] },
  { startSec: 6, endSec: 9, bars: [10, 20] },
];

function Harness({
  plays,
  lines = LINES,
  ...quiz
}: {
  plays: number;
  lines?: typeof LINES;
  question?: string;
  examFirst?: boolean;
}) {
  const player = useClipPlayer({
    clip: "c.mp4",
    lines,
    plays,
    ...quiz,
  });
  return (
    <>
      <AudioPlayer player={player} />
      <button
        type="button"
        onClick={() => {
          player.setExam(!player.examOn);
        }}
      >
        Exam
      </button>
    </>
  );
}

const status = () => screen.getByRole("status").textContent;
const current = () =>
  screen.getByRole("button", { current: true }).getAttribute("aria-label");
const heard = (container: HTMLElement) =>
  container.querySelectorAll("[data-heard]").length;

test("plays, pauses and goes on", async () => {
  const { container } = render(<Harness plays={2} />);
  expect(status()).toBe("Ready to play");
  await tap("Play clip");
  expect(status()).toBe("Playing… · 1×");
  media.reach(4);
  expect(current()).toBe("Line 2 of 3, at 0:03");
  expect(heard(container)).toBe(3);
  await tap("Pause clip");
  expect(status()).toBe("Paused");
  await tap("Play clip");
  expect(media.element.currentTime).toBe(4);
  media.end();
  expect(status()).toBe("Clip finished");
  expect(heard(container)).toBe(6);
  await tap("Play clip");
  expect(media.element.currentTime).toBe(0);
});

test("slow speed applies at once, and the times are longer", async () => {
  render(<Harness plays={2} />);
  await tap("Play clip");
  await tap("Slow speed, 0.75×");
  expect(media.element.playbackRate).toBe(SLOW_RATE);
  expect(status()).toBe("Playing… · 0.75×");
  expect(screen.getByText("0:12")).toBeInTheDocument();
  expect(current()).toBe("Line 1 of 3, at 0:00");
  await tap("Slow speed, 0.75×");
  expect(media.element.playbackRate).toBe(1);
  expect(screen.getByText("0:09")).toBeInTheDocument();
});

test("a segment picked while quiet is where the next play starts", async () => {
  render(<Harness plays={2} />);
  await tap(/^Line 3 of 3/);
  expect(media.played).toEqual([]);
  expect(status()).toBe("Line 3");
  await tap("Play clip");
  expect(media.element.currentTime).toBe(6);
  await tap(/^Line 2 of 3/);
  // Moved, not loaded again.
  expect(media.played).toHaveLength(1);
  expect(media.element.currentTime).toBe(3);
  expect(status()).toBe("Playing… · 1×");
});

test("Line says the current line again, or the one just before", async () => {
  render(<Harness plays={2} />);
  await tap("Play clip");
  media.reach(5);
  await tap(/^Line: /);
  expect(media.element.currentTime).toBe(3);
  media.reach(6.5);
  await tap(/^Line: /);
  expect(media.element.currentTime).toBe(3);
  media.reach(0.5);
  await tap(/^Line: /);
  expect(media.element.currentTime).toBe(0);
});

test("a clip that cannot be played says so, and can be tried again", async () => {
  render(<Harness plays={2} />);
  vi.spyOn(HTMLMediaElement.prototype, "play").mockRejectedValueOnce(
    new DOMException("", "NotSupportedError"),
  );
  await tap("Play clip");
  expect(status()).toBe("Could not play · tap play to try again");
  await tap("Play clip");
  expect(status()).toBe("Playing… · 1×");
});

test("Exam conditions lock everything until both plays finish", async () => {
  vi.useFakeTimers();
  render(<Harness plays={2} />);
  await tap("Slow speed, 0.75×");
  await tap("Exam");
  const locked = () => [
    button("Slow speed, 0.75×"),
    button(/^Line: /),
    button(/^Line 1 of 3/),
  ];
  for (const control of locked()) expect(control).toBeDisabled();
  expect(button("Slow speed, 0.75×")).toHaveTextContent("1×");
  expect(status()).toBe("Tap play · plays twice, no pause");
  await tap("Start exam playback");
  expect(media.element.playbackRate).toBe(1);
  expect(status()).toBe("Playing… 1 of 2");
  expect(button("Playing in exam conditions, no pause")).toHaveAttribute(
    "aria-disabled",
    "true",
  );
  media.end();
  expect(status()).toBe(`Pause before play 2 of 2 · 6 s`);
  await act(() => vi.advanceTimersByTimeAsync(EXAM_GAP_SEC * 1000));
  media.interrupt();
  expect(status()).toBe("Interrupted · tap play to go on");
  await tap("Go on with the clip");
  media.end();
  expect(status()).toBe("2 of 2 played · answer now");
  for (const control of locked()) expect(control).toBeEnabled();
  expect(screen.getAllByText("0:09")).toHaveLength(2);
  // Practice again, on the same clip.
  await tap("Play clip");
  expect(status()).toBe("Playing… · 1×");
});

test("switching Exam conditions off in mid-play stops the clip", async () => {
  vi.useFakeTimers();
  render(<Harness plays={1} />);
  await tap("Exam");
  expect(status()).toBe("Tap play · plays once, no pause");
  await tap("Start exam playback");
  await tap("Exam");
  expect(media.paused).toBe(true);
  expect(status()).toBe("Ready to play");
});

test("sound held for more of the file shows the waiting state", async () => {
  render(<Harness plays={2} />);
  const waits = () => {
    media.emit("waiting", () => undefined);
  };
  await tap("Play clip");
  waits();
  expect(status()).toBe("Loading…");
  media.emit("playing", () => undefined);
  expect(status()).toBe("Playing… · 1×");
  await tap("Exam");
  await tap("Start exam playback");
  waits();
  expect(status()).toBe("Loading…");
});

test("a file that breaks half way says it could not be played", async () => {
  render(<Harness plays={2} />);
  await tap("Play clip");
  media.fail();
  expect(status()).toBe("Could not play · tap play to try again");
});

const shown = () => screen.getAllByText(/^\d:\d\d$/)[0]?.textContent;
const hide = () => {
  vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
  act(() => {
    document.dispatchEvent(new Event("visibilitychange"));
  });
};
const externalPlay = () => {
  media.emit("play", () => {
    media.paused = media.ended = false;
  });
};
const refuseNext = () => {
  media.play.mockRejectedValueOnce(new DOMException("", "NotAllowedError"));
};

test("in the background practice pauses and keeps its place", async () => {
  render(<Harness plays={2} />);
  await tap("Play clip");
  media.reach(4);
  hide();
  expect(media.paused).toBe(true);
  expect(status()).toBe("Paused");
  expect(shown()).toBe("0:04");
});

test("Exam conditions stop practice, and a key cannot start it again", async () => {
  render(<Harness plays={2} />);
  await tap("Play clip");
  await tap("Exam");
  expect(media.paused).toBe(true);
  externalPlay();
  expect(media.paused).toBe(true);
  expect(status()).toBe("Tap play · plays twice, no pause");
});

test("a picked line gives way to whatever starts the sound", async () => {
  render(<Harness plays={2} />);
  await tap("Play clip");
  await tap("Pause clip");
  await tap(/^Line 3 of 3/);
  externalPlay();
  media.reach(4);
  expect(current()).toBe("Line 2 of 3, at 0:03");
});

test("after playing from a picked line the progress moves on", async () => {
  render(<Harness plays={2} />);
  await tap(/^Line 2 of 3/);
  await tap("Play clip");
  media.reach(7);
  expect(shown()).toBe("0:07");
});

test("a speed picked before Play is the speed it plays at", async () => {
  render(<Harness plays={2} />);
  await tap("Slow speed, 0.75×");
  await tap("Play clip");
  expect(media.element.playbackRate).toBe(SLOW_RATE);
});

test("a retry goes on from where the file broke", async () => {
  render(<Harness plays={2} />);
  await tap("Play clip");
  media.reach(7);
  media.fail();
  expect(shown()).toBe("0:07");
  await tap("Play clip");
  expect(media.element.currentTime).toBe(7);
});

test("a refused start says so, and keeps the picked line", async () => {
  render(<Harness plays={2} />);
  await tap(/^Line 3 of 3/);
  refuseNext();
  await tap("Play clip");
  expect(status()).toBe("Could not play · tap play to try again");
  await tap("Play clip");
  expect(media.element.currentTime).toBe(6);
});

test("after the exam, a break in practice keeps the bar where it was", async () => {
  render(<Harness plays={1} />);
  await tap("Exam");
  await tap("Start exam playback");
  media.end();
  await tap("Play clip");
  media.reach(4);
  media.fail();
  expect(current()).toBe("Line 2 of 3, at 0:03");
});

test("the exam's plays show their progress and time", async () => {
  vi.useFakeTimers();
  const { container } = render(<Harness plays={2} />);
  await tap("Exam");
  await tap("Start exam playback");
  media.reach(4);
  expect(shown()).toBe("0:04");
  expect(heard(container)).toBe(3);
  media.reach(10);
  expect(shown()).toBe("0:09");
  media.end();
  expect(heard(container)).toBe(6);
  expect(button(/^Line 1 of 3/)).toHaveAccessibleName(
    "Line 1 of 3, locked in exam conditions",
  );
});

test("switching Exam conditions forgets the picked line and the failure", async () => {
  render(<Harness plays={2} />);
  await tap(/^Line 3 of 3/);
  refuseNext();
  await tap("Play clip");
  await tap(/^Line 2 of 3/);
  await tap("Exam");
  await tap("Exam");
  expect(status()).not.toMatch(/Could not|^Line/);
});

test("the second tap of a double tap does not pause", async () => {
  render(<Harness plays={2} />);
  await tap("Play clip");
  fireEvent.click(button("Pause clip"), { detail: 2 });
  expect(media.paused).toBe(false);
});

test("the busy play button stays where the focus is", async () => {
  render(<Harness plays={2} />);
  await tap("Exam");
  await tap("Start exam playback");
  const busy = button("Playing in exam conditions, no pause");
  expect(busy).toHaveAttribute("aria-disabled", "true");
  expect(busy).toBeEnabled();
});

test("a Quiz starts in Exam conditions and hears the question", async () => {
  vi.useFakeTimers();
  render(<Harness plays={1} question="q.mp4" examFirst />);
  await tap("Start exam playback");
  media.end();
  await act(() => vi.advanceTimersByTimeAsync(EXAM_QUESTION_LEAD_SEC * 1000));
  expect(media.played).toEqual(["c.mp4", "q.mp4"]);
});

test("Exam conditions forget how far practice got", async () => {
  render(<Harness plays={1} />);
  await tap("Play clip");
  media.reach(4);
  await tap("Pause clip");
  await tap("Exam");
  await tap("Start exam playback");
  media.end();
  expect(shown()).toBe("0:09");
});

test("another question of a Quiz forgets what was done on the last", async () => {
  vi.useFakeTimers();
  const quiz = (question: string) => (
    <Harness plays={1} question={question} examFirst />
  );
  const hear = async () => {
    await tap("Start exam playback");
    media.end();
    await act(() => vi.advanceTimersByTimeAsync(EXAM_QUESTION_LEAD_SEC * 1000));
    media.end();
  };
  const { rerender } = render(quiz("q1.mp4"));
  await hear();
  await tap("Play clip");
  media.reach(4);
  await tap("Pause clip");
  refuseNext();
  await tap(/^Line: /);
  await tap(/^Line 3 of 3/);
  rerender(quiz("q2.mp4"));
  await hear();
  expect(shown()).toBe("0:09");
  expect(status()).not.toMatch(/Could not|^Line/);
  await tap("Play clip");
  expect(media.element.currentTime).toBe(0);
});

test.each([
  ["paused", true],
  ["still sounding", false],
])(
  "another question in practice starts over, the sound %s",
  async (_, pause) => {
    const { rerender } = render(<Harness plays={2} question="q1.mp4" />);
    await tap("Play clip");
    media.reach(4);
    if (pause) await tap("Pause clip");
    rerender(<Harness plays={2} question="q2.mp4" />);
    expect(media.paused).toBe(true);
    expect(shown()).toBe("0:00");
    expect(status()).toBe("Ready to play");
    await tap("Play clip");
    expect(media.element.currentTime).toBe(0);
    expect(status()).toBe("Playing… · 1×");
  },
);

// The strip of segments follows the line being heard (docs/listening.md §8).
// jsdom lays nothing out, so the places are made up: a strip 100 wide, and
// segments 40 wide, two of them whole in it.
describe("the strip follows the sound", () => {
  const MANY = [0, 1, 2, 3, 4, 5, 6, 7].map((n) => ({
    startSec: n * 3,
    endSec: n * 3 + 3,
    bars: [10],
  }));
  const WIDE = 100;
  const EACH = 40;

  let scrolled: number;
  let wide: number;
  let resize: () => void;
  afterEach(() => {
    vi.unstubAllGlobals();
  });
  beforeEach(() => {
    scrolled = 0;
    wide = WIDE;
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(changed: () => void) {
          resize = changed;
        }
        observe() {}
        disconnect() {}
      },
    );
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(
      function (this: Element) {
        const strip = this.getAttribute("role") === "group";
        const index = [...(this.parentElement?.children ?? [])].indexOf(this);
        const left = strip ? 0 : index * EACH - scrolled;
        return new DOMRect(left, 0, strip ? wide : EACH, 48);
      },
    );
    vi.spyOn(Element.prototype, "scrollLeft", "set").mockImplementation(
      (to) => {
        scrolled = to;
      },
    );
  });

  const strip = () => screen.getByRole("group", { name: "Lines of the clip" });
  // The learner drags the strip, and lifts the finger.
  const drag = (to: number) => {
    fireEvent.touchStart(strip(), { touches: [{}] });
    scrolled = to;
    fireEvent.scroll(strip());
    fireEvent.touchEnd(strip(), { touches: [] });
  };
  const hear = (line: number) => {
    media.reach(line * 3 + 1);
  };

  async function playing() {
    render(<Harness plays={1} lines={MANY} />);
    await tap("Play clip");
  }

  test("the line that leaves the strip is brought to its start", async () => {
    await playing();
    hear(1);
    expect(scrolled).toBe(0);
    hear(2);
    expect(scrolled).toBe(2 * EACH);
    hear(3);
    expect(scrolled).toBe(2 * EACH);
    hear(4);
    expect(scrolled).toBe(4 * EACH);
  });

  test("a learner who looks elsewhere is left there until the sound arrives", async () => {
    await playing();
    drag(5 * EACH);
    hear(1);
    hear(2);
    expect(scrolled).toBe(5 * EACH);
    hear(5);
    expect(scrolled).toBe(5 * EACH);
    hear(6);
    hear(7);
    expect(scrolled).toBe(7 * EACH);
  });

  test("a wheel is a hand too", async () => {
    await playing();
    fireEvent.wheel(strip());
    scrolled = 5 * EACH;
    hear(1);
    expect(scrolled).toBe(5 * EACH);
  });

  test("nothing moves under a finger", async () => {
    await playing();
    fireEvent.touchStart(strip(), { touches: [{}] });
    hear(2);
    expect(scrolled).toBe(0);
    fireEvent.touchCancel(strip(), { touches: [] });
    hear(3);
    expect(scrolled).toBe(3 * EACH);
  });

  test("a line still on its way does not stop the following", async () => {
    await playing();
    hear(4);
    // The glide has not got there when the next line starts.
    scrolled = 0;
    hear(5);
    expect(scrolled).toBe(5 * EACH);
  });

  test.each([
    ["Play", async () => tap("Play clip"), 0],
    ["Line", async () => tap(/^Line: /), 0],
  ])("%s brings back a line scrolled away", async (_, press, line) => {
    await playing();
    await tap("Pause clip");
    drag(5 * EACH);
    await press();
    expect(scrolled).toBe(line * EACH);
  });

  test("a tapped segment is shown whole", async () => {
    render(<Harness plays={1} lines={MANY} />);
    await tap(/^Line 3 of 8/);
    expect(scrolled).toBe(2 * EACH);
  });

  test("Exam conditions follow the plays, and add nothing", async () => {
    render(<Harness plays={1} lines={MANY} />);
    await tap("Exam");
    const before = screen.getAllByRole("button").length;
    await tap("Start exam playback");
    hear(2);
    expect(scrolled).toBe(2 * EACH);
    expect(screen.getAllByRole("button")).toHaveLength(before);
    expect(button(/^Line 3 of 8/)).toBeDisabled();
    act(() => {
      media.end();
    });
    expect(scrolled).toBe(7 * EACH);
  });

  // The line changes too, and the one before is out of view: only the tap
  // brings it.
  test("a segment tapped while playing is brought, the strip dragged away", async () => {
    await playing();
    drag(4.5 * EACH);
    await tap(/^Line 5 of 8/);
    expect(scrolled).toBe(4 * EACH);
  });

  test("Line while playing brings the same line back", async () => {
    await playing();
    media.reach(8);
    drag(5 * EACH);
    await tap(/^Line: /);
    expect(scrolled).toBe(2 * EACH);
  });

  test("the start of the exam brings back a line scrolled away", async () => {
    render(<Harness plays={1} lines={MANY} />);
    await tap("Exam");
    drag(5 * EACH);
    await tap("Start exam playback");
    expect(scrolled).toBe(0);
  });

  test("a mouse on the scroll bar is a hand", async () => {
    await playing();
    fireEvent.pointerDown(strip());
    scrolled = 5 * EACH;
    hear(1);
    expect(scrolled).toBe(5 * EACH);
  });

  test.each([
    ["focus moving", () => fireEvent.focus(button(/^Line 6 of 8/))],
    ["an arrow key", () => fireEvent.keyDown(strip(), { key: "ArrowRight" })],
    ["the End key", () => fireEvent.keyDown(strip(), { key: "End" })],
  ])("%s in the strip is a hand", async (_, use) => {
    await playing();
    use();
    scrolled = 5 * EACH;
    hear(1);
    expect(scrolled).toBe(5 * EACH);
  });

  test("a key that does not scroll is not a hand", async () => {
    await playing();
    fireEvent.keyDown(strip(), { key: "a" });
    scrolled = 5 * EACH;
    hear(1);
    expect(scrolled).toBe(EACH);
  });

  test("a tap that focuses a segment brings the following back", async () => {
    await playing();
    drag(5 * EACH);
    fireEvent.pointerDown(button(/^Line 6 of 8/));
    fireEvent.focus(button(/^Line 6 of 8/));
    await tap(/^Line 6 of 8/);
    hear(6);
    hear(7);
    expect(scrolled).toBe(7 * EACH);
  });

  test("a finger elsewhere on the screen does not hold the strip", async () => {
    await playing();
    fireEvent.touchStart(strip(), { touches: [{}] });
    fireEvent.touchEnd(strip(), { touches: [{ target: document.body }] });
    hear(2);
    expect(scrolled).toBe(2 * EACH);
    fireEvent.touchStart(strip(), { touches: [{}] });
    fireEvent.touchCancel(strip(), { touches: [{ target: document.body }] });
    hear(3);
    hear(4);
    expect(scrolled).toBe(4 * EACH);
  });

  test("a second finger still on the strip holds it", async () => {
    await playing();
    fireEvent.touchStart(strip(), { touches: [{}] });
    fireEvent.touchEnd(strip(), {
      touches: [{ target: button(/^Line 2 of 8/) }],
    });
    hear(2);
    expect(scrolled).toBe(0);
  });

  test("a pause does not move a strip nudged by hand", async () => {
    await playing();
    hear(2);
    drag(2.25 * EACH);
    await tap("Pause clip");
    expect(scrolled).toBe(2.25 * EACH);
  });

  test("half a pixel of rounding moves nothing", async () => {
    await playing();
    media.reach(8);
    scrolled = 2 * EACH + 0.4;
    await tap(/^Line: /);
    expect(scrolled).toBe(2 * EACH + 0.4);
  });

  // The phone is turned: the strip had room for every line, and has not now.
  const turn = () => {
    wide = WIDE;
    act(resize);
  };
  async function heardWide() {
    wide = MANY.length * EACH;
    await playing();
    hear(6);
    expect(scrolled).toBe(0);
  }

  test("a new size brings the line being followed", async () => {
    await heardWide();
    turn();
    expect(scrolled).toBe(6 * EACH);
  });

  test("a new size during a glide still brings the line", async () => {
    await playing();
    hear(6);
    scrolled = 0;
    fireEvent.scroll(strip());
    turn();
    expect(scrolled).toBe(6 * EACH);
  });

  test("a new size leaves a strip scrolled away", async () => {
    await playing();
    hear(6);
    drag(0);
    turn();
    expect(scrolled).toBe(0);
    // Until the line is asked for again.
    await tap(/^Line: /);
    scrolled = 0;
    turn();
    expect(scrolled).toBeGreaterThan(0);
  });

  test("a new size moves nothing under a finger", async () => {
    await heardWide();
    fireEvent.touchStart(strip(), { touches: [{}] });
    turn();
    expect(scrolled).toBe(0);
  });
});
