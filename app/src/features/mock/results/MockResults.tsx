// The score report of one mock, at /test/mock/results/:id. It asks for the
// marking of a result that waits for it, and again when the connection returns.

import { useEffect, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router";
import { ApiError } from "../../../data/api";
import {
  markMock,
  useMockResult,
  useRefusedMock,
  useWaitingMockById,
  useWritingSubmissions,
} from "../../../data/functions";
import { mockName } from "../../../lib/levels";
import { paperLength } from "../../../lib/mocks";
import { useOnline } from "../../../ui/useOnline";
import { isMarked } from "../review/feedback";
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
  const refused = useRefusedMock(id);
  const unsent = useWaitingMockById(id);
  const online = useOnline();
  const written = useWritingSubmissions(id)?.some((one) =>
    isMarked(one.feedback),
  );
  const navigate = useNavigate();
  // Set by the mock that led here, where the clock handed it in; it stays
  // with the address through a reload.
  const { state } = useLocation() as { state: { timeUp?: true } | null };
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
      if (!(error instanceof ApiError && error.code === "cap_reached")) {
        setFailed({ attempt, why: "failed" });
        return;
      }
      const { resetsAt } = error;
      // A time already past can be this device's clock running ahead, so the
      // cap is still said.
      const past = resetsAt !== undefined && Date.parse(resetsAt) <= Date.now();
      setFailed({ attempt, why: past ? "overdue" : "capped", resetsAt });
    });
  }, [id, waits, attempt]);

  // A screen left open until the cap is free says so.
  useEffect(() => {
    if (failed?.why !== "capped" || !failed.resetsAt) return;
    const timer = setTimeout(
      () => {
        setFailed({ attempt: failed.attempt, why: "free" });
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
      timeUp={state?.timeUp ?? false}
      refused={refused && mockName(refused.level, refused.length)}
      unsent={
        unsent && {
          level: unsent.level,
          length: paperLength(unsent.formId),
        }
      }
      marking={failed?.attempt === attempt ? failed.why : "running"}
      resetsAt={failed?.resetsAt}
      online={online}
      onRetry={() => {
        setAttempt(attempt + 1);
      }}
      onReview={() => {
        void navigate("review");
      }}
      onWriting={
        written
          ? () => {
              void navigate("writing");
            }
          : undefined
      }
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
