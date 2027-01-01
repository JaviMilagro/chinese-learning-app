// "Ready for the mock": 90 % of the level's words are mastered
// (docs/vocabulary.md 5.1). It unlocks nothing.

import { useNavigate } from "react-router";
import { dismissReady } from "../../data/functions";
import { CONTENT_MAX_LEVEL } from "../../lib/config";
import { mockOpens } from "../../lib/format";
import { byId } from "../../lib/levels";
import { once, tapCounts } from "../../lib/once";
import { Button } from "../../ui/Button";
import { focusScreenHeading } from "../../ui/focus";
import styles from "./today.module.css";

export function ReadyCard({
  level,
  mastered,
  total,
}: {
  level: number;
  mastered: number;
  total: number;
}) {
  const navigate = useNavigate();
  const { label } = byId(level);
  // A failure to keep it is said by the app.
  const close = () => void dismissReady(level).catch(() => undefined);
  return (
    <section
      className={`${String(styles.card)} ${String(styles.ready)}`}
      aria-labelledby="ready"
    >
      <h2 id="ready">Ready for the mock</h2>
      <p>
        You have mastered {mastered} of {total} {label} words.
        {level < CONTENT_MAX_LEVEL && ` ${mockOpens(byId(level + 1))}`}
      </p>
      <Button
        onClick={(clicks) => {
          if (!tapCounts(clicks)) return;
          close();
          void navigate("/test?tab=mock");
        }}
      >
        Go to the {label} mock
      </Button>
      <Button
        variant="ghost"
        onClick={once(() => {
          // The card goes, and the button with it.
          focusScreenHeading();
          close();
        })}
      >
        Not now
      </Button>
    </section>
  );
}
