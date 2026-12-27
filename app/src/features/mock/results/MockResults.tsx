// The score report of one mock, at /test/mock/results/:id. It asks for the
// marking of a result that waits for it, and again when the connection returns.

import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { ApiError } from "../../../data/api";
import { markMock, useMockResult } from "../../../data/functions";
import { useOnline } from "../../../ui/useOnline";
import { Report, type Marking } from "./Report";

// The marking under way of each result, so that coming back to the screen waits
// for the same one: the server refuses a second while the first runs.
const running = new Map<string, Promise<void>>();

function mark(id: string) {
  const current =
    running.get(id) ??
    markMock(id).finally(() => {
      running.delete(id);
    });
  running.set(id, current);
  return current;
}

function Result({ id }: { id: string }) {
  const result = useMockResult(id);
  const online = useOnline();
  const navigate = useNavigate();
  // Counts the times the marking was asked for anew.
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState<{
    attempt: number;
    why: Marking;
    resetsAt?: string | undefined;
  }>();
  const waits = typeof result === "object" && result?.status === "marking";

  useEffect(() => {
    const again = () => {
      setAttempt((count) => count + 1);
    };
    addEventListener("online", again);
    return () => {
      removeEventListener("online", again);
    };
  }, []);

  useEffect(() => {
    if (!waits || !navigator.onLine) return;
    mark(id).catch((error: unknown) => {
      const capped = error instanceof ApiError && error.code === "cap_reached";
      setFailed(
        capped
          ? { attempt, why: "capped", resetsAt: error.resetsAt }
          : { attempt, why: "failed" },
      );
    });
  }, [id, waits, attempt]);

  // A screen left open until the cap is free offers to try again.
  useEffect(() => {
    if (!failed?.resetsAt) return;
    const timer = setTimeout(
      () => {
        setFailed({ attempt: failed.attempt, why: "failed" });
      },
      Date.parse(failed.resetsAt) - Date.now(),
    );
    return () => {
      clearTimeout(timer);
    };
  }, [failed]);

  return (
    <Report
      result={result}
      marking={failed?.attempt === attempt ? failed.why : "running"}
      resetsAt={failed?.resetsAt}
      online={online}
      onRetry={() => {
        setAttempt(attempt + 1);
      }}
      onDone={() => {
        void navigate("/test?tab=mock");
      }}
    />
  );
}

export function MockResults() {
  const { id = "" } = useParams();
  // Keyed, so that another result starts with nothing of this one's.
  return <Result key={id} id={id} />;
}
