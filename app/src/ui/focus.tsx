// Where the focus goes when what is on screen changes, so that a screen reader
// says so (docs/contracts/app.md, Screens).

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from "react";

// For a screen's level-one heading, with tabIndex={-1}: names the page, and
// takes the focus on arrival. A title that changes while the learner stays
// renames the page and leaves the focus where they are.
export function useScreenHeading(title: string) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    document.title = `${title} · Learn Chinese`;
  }, [title]);
  useEffect(() => {
    // A message that came with the screen keeps the focus, so that it is read.
    if (!document.activeElement?.matches('[role="alert"]:not([data-lasting])'))
      heading.current?.focus();
  }, []);
  return heading;
}

// The message that came while a dialog was open, once none is: whether one took
// the focus.
export function focusUnread() {
  if (document.querySelector("dialog[open]")) return false;
  const unread = document.querySelector<HTMLElement>("[data-unread]");
  if (!unread) return false;
  delete unread.dataset.unread;
  unread.focus();
  return true;
}

// For a component whose own place for the focus has gone.
export function focusScreenHeading() {
  const heading = document.querySelector("h1");
  if (!heading) return;
  heading.tabIndex = -1;
  heading.focus();
}

// A message that takes the focus as it appears, so that it is read. A lasting
// one stands over the screens: it did not come with any of them.
export function Notice({
  children,
  lasting = false,
  className,
}: {
  children: ReactNode;
  lasting?: boolean;
  className?: string;
}) {
  const notice = useRef<HTMLElement>(null);
  useEffect(() => {
    const box = notice.current;
    box?.focus();
    // Behind a dialog, which holds the focus: taken when that closes.
    if (box && document.activeElement !== box) box.dataset.unread = "";
  }, []);
  const Box = lasting ? "div" : "p";
  return (
    <Box
      role="alert"
      tabIndex={-1}
      ref={(element: HTMLElement | null) => {
        notice.current = element;
      }}
      data-lasting={lasting || undefined}
      className={className}
    >
      {children}
    </Box>
  );
}

// One message at a time. Each call shows it anew, so the same words said twice
// are read twice.
export function useMessage(initial: string | null = null) {
  const [said, setSaid] = useState({ text: initial, times: 0 });
  const say = useCallback((text: string | null) => {
    setSaid(({ times }) => ({ text, times: times + 1 }));
  }, []);
  // A key no sibling of the message can have.
  const id = useId();
  const message = said.text && (
    <Notice key={`${id}${String(said.times)}`}>{said.text}</Notice>
  );
  return [message, say] as const;
}
