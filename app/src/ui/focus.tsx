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
    if (!document.activeElement?.matches('[role="alert"]'))
      heading.current?.focus();
  }, []);
  return heading;
}

// For a component whose own place for the focus has gone.
export function focusScreenHeading() {
  const heading = document.querySelector("h1");
  if (!heading) return;
  heading.tabIndex = -1;
  heading.focus();
}

function Notice({ children }: { children: ReactNode }) {
  const notice = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    notice.current?.focus();
  }, []);
  return (
    <p role="alert" tabIndex={-1} ref={notice}>
      {children}
    </p>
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
