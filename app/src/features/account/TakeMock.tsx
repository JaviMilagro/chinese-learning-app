// The way to a mock from the profile (docs/account.md §3.4). With one under way
// it leads back to that one, and switches nothing. Otherwise it leads to the mock
// choice: the Test Me hub offers the mock of the level being studied only, so a
// learner who has moved down is switched first, and told so before the press.

import { useId, useRef } from "react";
import { useNavigate } from "react-router";
import { setLevel } from "../../data/functions";
import { useKeptMock } from "../../data/keptMock";
import { byId, levels, mockName } from "../../lib/levels";
import { hasMock, paperIds, paperLength } from "../../lib/mocks";
import { Unsaved } from "../../lib/unsaved";
import { Button } from "../../ui/Button";
import { useMessage } from "../../ui/focus";
import { tapCounts } from "../../lib/once";
import styles from "./profile.module.css";

// The mock kept on this device, unless it was handed in or its paper has left the
// app. Undefined until that is read, null when there is none.
function useUnderWay() {
  const { kept, formId = "", handedIn } = useKeptMock();
  if (kept === undefined) return undefined;
  const level = levels.find(({ id }) => paperIds(id).includes(formId))?.id;
  if (level === undefined || handedIn) return null;
  const length: "full" | "mini" = paperLength(formId);
  return { level, length };
}

export function TakeMock({
  level,
  current,
}: {
  // The level of the mock, and the one being studied.
  level: number;
  current: number;
}) {
  const navigate = useNavigate();
  const [problem, report] = useMessage();
  // A second press while the first is under way does nothing.
  const going = useRef(false);
  const underWay = useUnderWay();
  const line = useId();
  const { label } = byId(level);
  async function take() {
    if (going.current) return;
    going.current = true;
    report(null);
    try {
      // Kept and sent later when there is no connection.
      if (level !== current) await setLevel(level);
      void navigate("/test?tab=mock");
    } catch (error) {
      going.current = false;
      // The app has said a change that could not be saved.
      if (!(error instanceof Unsaved))
        report("That did not work. Please try again.");
    }
  }
  if (underWay === undefined) return null;
  if (underWay)
    return (
      <Button
        onClick={(clicks) => {
          // A second click would open it twice.
          if (tapCounts(clicks)) void navigate(`/test/mock/${underWay.length}`);
        }}
      >
        Continue {mockName(underWay.level, underWay.length)}
      </Button>
    );
  if (!hasMock(level)) return null;
  const switches = level !== current;
  return (
    <>
      {switches && (
        <p id={line} className={styles.muted}>
          This switches you to {label}.
        </p>
      )}
      <Button
        describedBy={switches ? line : undefined}
        onClick={() => void take()}
      >
        Take {label} mock
      </Button>
      {problem}
    </>
  );
}
