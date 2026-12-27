// A running mock on the screen, for the tests of its sections.

import { render } from "@testing-library/react";
import { useState } from "react";
import { BrowserRouter } from "react-router";
import { Running } from "./Mock";
import type { Paper } from "./paper";
import type { Session } from "./session";

// What it saved last.
export function showMock(paper: Paper, initial: Session) {
  const held = { current: null as Session | null };
  function Screen() {
    const [kept, setKept] = useState<unknown>(null);
    return (
      <Running
        paper={paper}
        initial={initial}
        kept={kept}
        save={(session) => {
          held.current = session;
          setKept((was: unknown) => was ?? session);
          return Promise.resolve();
        }}
        onTake={() => {}}
      />
    );
  }
  render(
    <BrowserRouter>
      <Screen />
    </BrowserRouter>,
  );
  return held;
}
