// Sheet, ConfirmDialog, Toast and Disclosure (docs/code-standards.md §1). What
// only a browser does with a dialog is in e2e/.

import { act, fireEvent, render, screen } from "@testing-library/react";
import { StrictMode, useState } from "react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { ConfirmDialog } from "./ConfirmDialog";
import { Disclosure } from "./Disclosure";
import { Sheet } from "./Sheet";
import { TOAST_MS, useToast } from "./Toast";

// jsdom has no modal dialogs.
beforeEach(() => {
  Object.assign(HTMLDialogElement.prototype, {
    showModal(this: HTMLDialogElement) {
      this.open = true;
    },
    close(this: HTMLDialogElement) {
      this.open = false;
    },
  });
});
afterEach(() => {
  vi.useRealTimers();
});

const button = (name: string) => screen.getByRole("button", { name });
const tap = (element: Element) => {
  fireEvent.pointerDown(element);
  fireEvent.click(element);
};
const asked = () => fireEvent(screen.getByRole("dialog"), new Event("cancel"));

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
  tap(screen.getByText("Pick one"));
  fireEvent.pointerDown(screen.getByText("Pick one"));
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
