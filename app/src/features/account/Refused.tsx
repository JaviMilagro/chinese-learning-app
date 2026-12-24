import { useRef } from "react";
import { dismissRefused, useRefused } from "../../data/account";
import { useMessage } from "../../ui/focus";

const CHANGES = {
  level: "Change of level",
  practice: "Practice results",
  saved: "Saved items",
};

// The changes the server refused, until the learner has seen them.
export function Refused() {
  const refused = useRefused();
  const [message, say] = useMessage();
  const heading = useRef<HTMLHeadingElement>(null);
  if (refused.length === 0) return null;

  async function dismiss(id: number) {
    say(null);
    // The button goes with its row: the list's heading takes the focus, or the
    // screen's when this was the last one.
    const next =
      refused.length > 1 ? heading.current : document.querySelector("h1");
    try {
      await dismissRefused(id);
      next?.focus();
    } catch {
      say("That did not work. Try again.");
    }
  }

  return (
    <section aria-labelledby="refused">
      <h2 id="refused" ref={heading} tabIndex={-1}>
        Changes the server refused
      </h2>
      {message}
      <ul>
        {refused.map(({ id, change }) => (
          <li key={id}>
            {CHANGES[change]}{" "}
            <button type="button" onClick={() => void dismiss(id)}>
              Dismiss
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
