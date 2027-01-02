// A running mock on the screen, for the tests of its sections.

import { render } from "@testing-library/react";
import { useCallback, useState } from "react";
import { BrowserRouter } from "react-router";
import { Running } from "./Mock";
import type { Paper } from "./paper";
import type { Session } from "./session";

// What it saved last.
export function showMock(paper: Paper, initial: Session) {
  const held = {
    current: null as Session | null,
    // The tab each drop was held by.
    drops: [] as (string | undefined)[],
    tab: undefined as string | undefined,
  };
  function Screen() {
    const [kept, setKept] = useState<unknown>(null);
    // As the app's screens are, drawn again at every save.
    const [, setSaves] = useState(0);
    // The same function each time, as the app's is.
    const save = useCallback((session: Session | null, heldBy?: string) => {
      held.current = session;
      if (session === null) held.drops.push(heldBy);
      else held.tab = (session as Session & { tab: string }).tab;
      setSaves((n) => n + 1);
      setKept((was: unknown) => (session === null ? null : (was ?? session)));
      // Stored a little later, after the screen has been drawn again.
      return new Promise<void>((done) => setTimeout(done, 5));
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
