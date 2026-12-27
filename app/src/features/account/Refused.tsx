import { useRef } from "react";
import { dismissRefused, useRefused } from "../../data/account";
import { mockName } from "../../lib/levels";
import { useMessage } from "../../ui/focus";

const CHANGES = {
  level: "Change of level",
  practice: "Practice results",
  mock: "Mock exam",
  saved: "Saved items",
};

// The changes the server refused, until the learner has seen them: each kind
// or mock once, and one button for those listed.
export function Refused() {
  const refused = useRefused();
  const [message, say] = useMessage();
  const heading = useRef<HTMLHeadingElement>(null);
  if (refused.length === 0) return null;
  // A mock is named; the rest are kinds of change.
  const names = [
    ...new Set(
      refused.map(({ change, mock }) =>
        mock ? mockName(mock.level, mock.length) : CHANGES[change],
      ),
    ),
  ];

  async function dismiss() {
    say(null);
    try {
      const left = await dismissRefused(refused.map(({ id }) => id));
      // The list's heading takes the focus while there is more to read, and
      // the screen's once the list is gone.
      (left > 0 ? heading.current : document.querySelector("h1"))?.focus();
    } catch {
      say("That did not work. Try again.");
    }
  }

  return (
    <section aria-labelledby="refused">
      <h2 id="refused" ref={heading} tabIndex={-1}>
        Changes that could not be saved
      </h2>
      {message}
      <ul>
        {names.map((name) => (
          <li key={name}>{name}</li>
        ))}
      </ul>
      <button type="button" onClick={() => void dismiss()}>
        Dismiss
      </button>
    </section>
  );
}
