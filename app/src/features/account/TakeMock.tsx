// The way to the mock choice (docs/account.md §3.4). The Test Me hub offers the
// mock of the level being studied only, so a learner who has moved down is
// switched first, and told so before the press.

import { useRef } from "react";
import { useNavigate } from "react-router";
import { setLevel } from "../../data/functions";
import { byId } from "../../lib/levels";
import { Button } from "../../ui/Button";
import { useMessage } from "../../ui/focus";
import styles from "./profile.module.css";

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
  const { label } = byId(level);
  async function take() {
    if (going.current) return;
    going.current = true;
    report(null);
    try {
      // Kept and sent later when there is no connection.
      if (level !== current) await setLevel(level);
      void navigate("/test?tab=mock");
    } catch {
      going.current = false;
      report("That did not work. Please try again.");
    }
  }
  return (
    <>
      {level !== current && (
        <p className={styles.muted}>This switches you to {label}.</p>
      )}
      <Button onClick={() => void take()}>Take {label} mock</Button>
      {problem}
    </>
  );
}
