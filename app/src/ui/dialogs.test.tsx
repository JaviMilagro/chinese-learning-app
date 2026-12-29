// Sheet, ConfirmDialog, Toast and Disclosure (docs/code-standards.md §1). What
// only a browser does with a dialog is in e2e/.

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { StrictMode, useState } from "react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { ConfirmDialog } from "./ConfirmDialog";
import { Disclosure } from "./Disclosure";
import { SETTLE_MS } from "./press";
import { fingerTap } from "../lib/test-touch";
import { Sheet } from "./Sheet";
import { TOAST_MS, useToast } from "./Toast";
import { standInForDialog } from "./test-dialog";

// jsdom has no modal dialogs.
beforeEach(() => {
  vi.useFakeTimers();
  standInForDialog();
});
afterEach(() => {
  // What a closed sheet listens for ends with the test.
  cleanup();
  act(() => {
    vi.runOnlyPendingTimers();
  });
  vi.useRealTimers();
});

const button = (name: string) => screen.getByRole("button", { name });
const tap = (element: Element) => {
  fireEvent.pointerDown(element);
  fireEvent.pointerUp(element);
  fireEvent.click(element);
};
const cancel = () => new Event("cancel", { cancelable: true });
const asked = () => fireEvent(screen.getByRole("dialog"), cancel());
// Long enough for a dialog to have been read.
const read = () => {
  act(() => {
    vi.advanceTimersByTime(SETTLE_MS);
  });
};

function Opener({ onClosed = () => undefined }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => {
          setOpen(true);
        }}
      >
        Open
      </button>
      {open && (
        <Sheet
          title="Topics"
          onClose={() => {
            setOpen(false);
            onClosed();
          }}
        >
          <p>Pick one</p>
        </Sheet>
      )}
    </>
  );
}

const open = () => {
  button("Open").focus();
  fireEvent.click(button("Open"));
  return screen.getByRole("dialog", { name: "Topics" });
};

test.each([
  [
    "its close button",
    () => {
      tap(button("Close"));
    },
  ],
  [
    "a tap on the scrim",
    () => {
      tap(screen.getByRole("dialog"));
    },
  ],
  ["Escape", asked],
  [
    "a browser that closes it",
    () => {
      const dialog = screen.getByRole<HTMLDialogElement>("dialog");
      dialog.open = false;
      fireEvent(dialog, new Event("close"));
    },
  ],
])("%s closes a sheet and gives the focus back", (_, close) => {
  render(<Opener />, { wrapper: StrictMode });
  expect(open()).toHaveAttribute("aria-modal", "true");
  expect(document.activeElement).toBe(button("Close"));
  read();
  act(() => {
    close();
  });
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(document.activeElement).toBe(button("Open"));
});

test("neither a tap inside nor a drag to the scrim closes a sheet", () => {
  const closed = vi.fn();
  render(<Opener onClosed={closed} />);
  const dialog = open();
  read();
  tap(screen.getByText("Pick one"));
  fireEvent.pointerDown(screen.getByText("Pick one"));
  fireEvent.pointerUp(dialog);
  fireEvent.click(dialog);
  // And the other way: down on the scrim, up inside.
  fireEvent.pointerDown(dialog);
  fireEvent.pointerUp(screen.getByText("Pick one"));
  fireEvent.click(dialog);
  // A late notice of a close that was undone.
  fireEvent(dialog, new Event("close"));
  expect(closed).not.toHaveBeenCalled();
});

const confirm = (
  more: { danger?: boolean; confirmDisabled?: boolean } = {},
) => {
  const onConfirm = vi.fn();
  const onCancel = vi.fn();
  render(
    <ConfirmDialog
      title="Sign out?"
      confirmLabel="Sign out"
      onConfirm={onConfirm}
      onCancel={onCancel}
      {...more}
    >
      <p>Your progress stays.</p>
    </ConfirmDialog>,
  );
  return { onConfirm, onCancel };
};

test("a confirm dialog answers yes or no", () => {
  const { onConfirm, onCancel } = confirm();
  screen.getByRole("dialog", { name: "Sign out?" });
  read();
  fireEvent.click(button("Sign out"));
  expect(onConfirm).toHaveBeenCalledOnce();
  fireEvent.click(button("Cancel"));
  tap(screen.getByRole("dialog"));
  asked();
  expect(onCancel).toHaveBeenCalledTimes(3);
});

// docs/account.md: a stray tap dismisses no destructive confirmation; Escape
// does what Cancel does.
test("a dangerous one ignores the scrim, and Escape cancels", () => {
  const { onConfirm, onCancel } = confirm({
    danger: true,
    confirmDisabled: true,
  });
  tap(screen.getByRole("dialog"));
  expect(onCancel).not.toHaveBeenCalled();
  expect(button("Sign out")).toBeDisabled();
  asked();
  expect(onCancel).toHaveBeenCalledOnce();
  expect(onConfirm).not.toHaveBeenCalled();
});

test("a dangerous answer takes no press that came too soon", () => {
  const { onConfirm } = confirm({ danger: true });
  const answer = button("Sign out");
  fireEvent.click(answer);
  // Began too soon, however late it ends.
  fireEvent.pointerDown(answer);
  read();
  fireEvent.click(answer);
  fireEvent.keyDown(answer, { key: "Tab" });
  // The second click of a double tap.
  fireEvent.click(answer, { detail: 2 });
  expect(onConfirm).not.toHaveBeenCalled();
  fireEvent.keyDown(answer, { key: "Enter" });
  fireEvent.click(answer);
  expect(onConfirm).toHaveBeenCalledOnce();
  expect(fireEvent.keyDown(answer, { key: "Enter", repeat: true })).toBe(false);
});

test("a busy one stays, whatever is pressed, and opens again", () => {
  const onCancel = vi.fn();
  render(
    <ConfirmDialog
      title="Sign out?"
      confirmLabel="Sign out"
      busy
      onConfirm={onCancel}
      onCancel={onCancel}
    >
      <p role="status">Your progress stays.</p>
    </ConfirmDialog>,
    { wrapper: StrictMode },
  );
  const dialog = screen.getByRole<HTMLDialogElement>("dialog");
  read();
  tap(dialog);
  // Each Escape is held off, not only ignored.
  for (let i = 0; i < 3; i++) expect(fireEvent(dialog, cancel())).toBe(false);
  act(() => {
    dialog.open = false;
    fireEvent(dialog, new Event("close"));
  });
  expect(dialog.open).toBe(true);
  expect(onCancel).not.toHaveBeenCalled();
  expect(button("Cancel")).toBeDisabled();
  expect(button("Sign out")).toBeDisabled();
  // Its own line, not the first status in it.
  expect(document.activeElement).toBe(screen.getByText("Working…"));
});

test("a screen that keeps a closed dialog has it opened again", () => {
  const { onCancel } = confirm();
  const dialog = screen.getByRole<HTMLDialogElement>("dialog");
  act(() => {
    // A cancel that cannot be prevented, then the close it brings.
    fireEvent(dialog, new Event("cancel"));
    dialog.open = false;
    fireEvent(dialog, new Event("close"));
  });
  expect(onCancel).toHaveBeenCalledOnce();
  expect(dialog.open).toBe(true);
});

test("Escape on a confirm inside a sheet leaves the sheet", () => {
  const closed = vi.fn();
  const cancelled = vi.fn();
  render(
    <Sheet title="Topics" onClose={closed}>
      <ConfirmDialog
        title="Sure?"
        confirmLabel="Yes"
        onConfirm={cancelled}
        onCancel={cancelled}
      >
        <p>Really.</p>
      </ConfirmDialog>
    </Sheet>,
  );
  const inner = screen.getByRole("dialog", { name: "Sure?" });
  fireEvent(inner, cancel());
  act(() => {
    fireEvent(inner, new Event("close"));
  });
  expect(cancelled).toHaveBeenCalledOnce();
  expect(closed).not.toHaveBeenCalled();
});

test("when the opener has gone, the screen's heading takes the focus", async () => {
  function Rows() {
    const [there, setThere] = useState(true);
    const [asking, setAsking] = useState(false);
    return (
      <>
        <h1>Saved</h1>
        {there && (
          <button
            type="button"
            onClick={() => {
              setAsking(true);
            }}
          >
            Remove
          </button>
        )}
        {asking && (
          <ConfirmDialog
            title="Remove it?"
            confirmLabel="Yes"
            onConfirm={() => {
              setThere(false);
              setAsking(false);
            }}
            onCancel={() => {
              setAsking(false);
            }}
          >
            <p>It goes.</p>
          </ConfirmDialog>
        )}
      </>
    );
  }
  render(<Rows />);
  button("Remove").focus();
  fireEvent.click(button("Remove"));
  await act(async () => {
    fireEvent.click(button("Yes"));
    await Promise.resolve();
  });
  expect(document.activeElement).toBe(screen.getByRole("heading"));
});

function Notices() {
  const [toast, show] = useToast();
  return (
    <>
      <button
        type="button"
        onClick={() => {
          show("Added to review");
        }}
      >
        Add
      </button>
      <button
        type="button"
        onClick={() => {
          show("a".repeat(200));
        }}
      >
        Long
      </button>
      <button
        type="button"
        onClick={() => {
          show(null);
        }}
      >
        Clear
      </button>
      {toast}
    </>
  );
}

const passes = (ms: number) => {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
};
const notice = () => screen.getByRole("status");

test("a toast is announced and leaves by itself", () => {
  vi.useFakeTimers();
  render(<Notices />);
  expect(notice()).toBeEmptyDOMElement();
  fireEvent.click(button("Add"));
  const first = screen.getByText("Added to review");
  expect(notice()).toContainElement(first);
  passes(TOAST_MS - 1);
  // The same words again are new, and have their own time.
  fireEvent.click(button("Add"));
  expect(screen.getByText("Added to review")).not.toBe(first);
  passes(TOAST_MS - 1);
  expect(notice()).not.toBeEmptyDOMElement();
  passes(1);
  expect(notice()).toBeEmptyDOMElement();
});

test("it stays while the focus is in it, and gives the focus back", () => {
  vi.useFakeTimers();
  render(<Notices />);
  button("Add").focus();
  fireEvent.click(button("Add"));
  act(() => {
    button("Dismiss notice").focus();
  });
  passes(TOAST_MS * 2);
  fireEvent.click(button("Dismiss notice"));
  expect(notice()).toBeEmptyDOMElement();
  expect(document.activeElement).toBe(button("Add"));
  // The next one leaves by itself again.
  fireEvent.click(button("Add"));
  passes(TOAST_MS);
  expect(notice()).toBeEmptyDOMElement();
});

test("leaving a toast lets its time run again", () => {
  vi.useFakeTimers();
  render(<Notices />);
  fireEvent.click(button("Add"));
  act(() => {
    button("Dismiss notice").focus();
  });
  act(() => {
    button("Add").focus();
  });
  passes(TOAST_MS);
  expect(notice()).toBeEmptyDOMElement();
});

test("a long toast has longer, and waits under the pointer", () => {
  render(<Notices />);
  fireEvent.click(button("Long"));
  passes(TOAST_MS);
  expect(notice()).not.toBeEmptyDOMElement();
  const long = screen.getByText("a".repeat(200));
  fireEvent.pointerEnter(long.parentElement as Element);
  passes(60_000);
  expect(notice()).not.toBeEmptyDOMElement();
  fireEvent.pointerLeave(long.parentElement as Element);
  passes(200 * 80);
  expect(notice()).toBeEmptyDOMElement();
});

test("what held one toast does not hold the next", () => {
  render(<Notices />);
  button("Add").focus();
  fireEvent.click(button("Add"));
  act(() => {
    button("Dismiss notice").focus();
  });
  fireEvent.click(button("Clear"));
  fireEvent.click(button("Add"));
  passes(TOAST_MS);
  expect(notice()).toBeEmptyDOMElement();
  // Nor does it send the focus back to where that one was entered from.
  fireEvent.click(button("Add"));
  act(() => {
    (document.activeElement as HTMLElement).blur();
    button("Dismiss notice").focus();
  });
  fireEvent.click(button("Dismiss notice"));
  expect(document.activeElement).not.toBe(button("Add"));
});

test("a disclosure is closed until asked, under one label", () => {
  render(
    <Disclosure label="View breakdown" count={3}>
      <p>Listening</p>
    </Disclosure>,
  );
  const toggle = button("View breakdown 3");
  const panel = screen.getByText("Listening").parentElement;
  expect(toggle).toHaveAttribute("aria-expanded", "false");
  expect(toggle).toHaveAttribute("aria-controls", panel?.id);
  expect(panel).not.toBeVisible();
  fireEvent.click(toggle);
  expect(toggle).toHaveAttribute("aria-expanded", "true");
  expect(toggle).toHaveAccessibleName("View breakdown 3");
  expect(panel).toBeVisible();
});

test("a disclosure's label can mark its Chinese", () => {
  render(
    <Disclosure
      label={
        <>
          Tip: <span lang="zh-CN">两碗米饭</span>
        </>
      }
    >
      <p>Two bowls of rice</p>
    </Disclosure>,
  );
  button("Tip: 两碗米饭");
  expect(screen.getByText("两碗米饭")).toHaveAttribute("lang", "zh-CN");
});

test("a sheet stays while a confirm inside it is busy", () => {
  const closed = vi.fn();
  render(
    <Sheet title="Topics" onClose={closed}>
      <ConfirmDialog
        title="Sure?"
        confirmLabel="Yes"
        busy
        onConfirm={closed}
        onCancel={closed}
      >
        <p>Really.</p>
      </ConfirmDialog>
    </Sheet>,
  );
  const sheet = screen.getByRole<HTMLDialogElement>("dialog", {
    name: "Topics",
  });
  read();
  tap(sheet);
  fireEvent(sheet, cancel());
  act(() => {
    sheet.open = false;
    fireEvent(sheet, new Event("close"));
  });
  expect(closed).not.toHaveBeenCalled();
  expect(sheet.open).toBe(true);
  expect(document.activeElement).toBe(screen.getByText("Working…"));
});

// A sheet, open or closed, over a button.
const overButton = (pressed: () => void) => {
  function view(open: boolean) {
    return (
      <>
        <button type="button" onClick={pressed}>
          Under
        </button>
        {open && (
          <Sheet title="Topics" onClose={() => undefined}>
            Words
          </Sheet>
        )}
      </>
    );
  }
  return view;
};

// The sheet closes under the first tap of a double tap: the second would press
// what was beneath it.
test("the second click of a double tap on a closing sheet is not heard", () => {
  const pressed = vi.fn();
  const view = overButton(pressed);
  const { rerender } = render(view(true));
  rerender(view(false));
  const under = screen.getByRole("button", { name: "Under" });
  fireEvent.click(under, { detail: 2 });
  expect(pressed).not.toHaveBeenCalled();
  fireEvent.click(under, { detail: 1 });
  expect(pressed).toHaveBeenCalledTimes(1);
  act(() => {
    vi.runAllTimers();
  });
  fireEvent.click(under, { detail: 2 });
  expect(pressed).toHaveBeenCalledTimes(2);
});

test("a finger's second tap on a closing sheet is not heard", () => {
  const pressed = vi.fn();
  const view = overButton(pressed);
  const { rerender } = render(view(true));
  // The tap that closes the sheet.
  fingerTap(screen.getByText("Words"), 10_000);
  rerender(view(false));
  fingerTap(button("Under"), 10_150);
  expect(pressed).not.toHaveBeenCalled();
  fingerTap(button("Under"), 10_600);
  expect(pressed).toHaveBeenCalledOnce();
});
