// The end of a mock (docs/test-me.md §6): it is stored to be sent, the running
// copy is dropped, and its result takes this screen's place.

import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { submitMock } from "../../data/functions";
import { Button } from "../../ui/Button";
import { Loading } from "../../ui/Loading";
import { ScreenHeader } from "../../ui/ScreenHeader";
import styles from "./mock.module.css";
import type { Paper } from "./paper";
import { request, type Session } from "./session";
import { TimeUp } from "./TimeUp";

// The one being stored, by its id, so that it is stored once however often the
// screen asks.
const storing = new Map<string, Promise<void>>();

function store(paper: Paper, session: Session) {
  const id = session.resultId;
  const current =
    storing.get(id) ??
    submitMock(request(paper, session)).finally(() => {
      storing.delete(id);
    });
  storing.set(id, current);
  return current;
}

export function HandIn({
  paper,
  session,
  timeUp,
  drop,
  onBack,
}: {
  paper: Paper;
  session: Session;
  // The clock handed in the last section.
  timeUp: boolean;
  // Empties the device's running copy.
  drop: () => Promise<void>;
  onBack: () => void;
}) {
  const navigate = useNavigate();
  const [state, setState] = useState<"saving" | "failed" | "stored">("saving");
  const result = `/test/mock/results/${session.resultId}`;
  const show = () => {
    void navigate(result, { replace: true });
  };
  useEffect(() => {
    if (state !== "saving") return;
    let left = false;
    store(paper, session)
      .then(drop)
      .then(
        () => {
          if (left) return;
          // Not asked again if the screen is drawn once more.
          setState("stored");
          // Where the clock ended it, that is said first.
          if (!timeUp) void navigate(result, { replace: true });
        },
        () => {
          if (!left) setState("failed");
        },
      );
    return () => {
      left = true;
    };
  }, [state, paper, session, timeUp, drop, navigate, result]);
  return (
    <>
      <ScreenHeader
        backLabel="Back to Test Me"
        onBack={onBack}
        title="The mock is over"
      />
      {timeUp && <TimeUp />}
      {state === "saving" && <Loading />}
      {state === "failed" && (
        <>
          <p role="alert" className={styles.note}>
            This mock could not be saved on this device.
          </p>
          <Button
            onClick={() => {
              setState("saving");
            }}
          >
            Try again
          </Button>
        </>
      )}
      {state === "stored" && timeUp && (
        <Button onClick={show}>See your result</Button>
      )}
    </>
  );
}
