// A running mock on the screen, for the tests of its sections.

import { render } from "@testing-library/react";
import { useCallback, useState } from "react";
import { BrowserRouter } from "react-router";
import { Running } from "./Mock";
import type { Paper } from "./paper";
import type { Session } from "./session";

// What it saved last.
export function showMock(paper: Paper, initial: Session) {
  const held = { current: null as Session | null };
  function Screen() {
    const [kept, setKept] = useState<unknown>(null);
    // The same function each time, as the app's is.
    const save = useCallback((session: Session | null) => {
      held.current = session;
      setKept((was: unknown) => was ?? session);
      return Promise.resolve();
    }, []);
    return (
      <Running
        paper={paper}
        initial={initial}
        kept={kept}
        save={save}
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
