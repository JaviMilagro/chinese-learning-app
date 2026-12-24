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
  if (refused.length === 0) return null;

  async function dismiss(id: number) {
    say(null);
    try {
      await dismissRefused(id);
    } catch {
      say("That did not work. Try again.");
    }
  }

  return (
    <section aria-labelledby="refused">
      <h2 id="refused">Changes the server refused</h2>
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
