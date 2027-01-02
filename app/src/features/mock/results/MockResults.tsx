// The score report of one mock, at /test/mock/results/:id. It asks for the
// marking of a result that waits for it, and again when the connection returns.

import { useEffect, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router";
import {
  useMockResult,
  useRefusedMock,
  useWaitingMockById,
  useWritingSubmissions,
} from "../../../data/functions";
import { useWaking } from "../../../data/open";
import { mockName } from "../../../lib/levels";
import { paperLength } from "../../../lib/mocks";
import { useOnline } from "../../../ui/useOnline";
import { isMarked } from "../review/feedback";
import { forgetClosed, mark, useMarking } from "./marking";
import { Report } from "./Report";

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
  const waits = typeof result === "object" && result?.status === "marking";
  // A server that sleeps holds up the sending of a mock and its marking.
  const waking = useWaking(waits || result === "waiting");

  useEffect(() => {
    if (!waits) return;
    const ask = () => {
      if (navigator.onLine) mark(id);
    };
    ask();
    addEventListener("online", ask);
    return () => {
      removeEventListener("online", ask);
    };
  }, [id, waits]);

  useEffect(
    () => () => {
      forgetClosed(id);
    },
    [id],
  );

  // After the asking: a screen that asks does not look at once.
  const marking = useMarking(waits ? id : undefined);
  const resetsAt = marking?.resetsAt;

  // A screen left open until the cap is free says so.
  const [freed, setFreed] = useState<string>();
  const capped = marking?.at === "capped";
  useEffect(() => {
    if (!capped || !resetsAt) return;
    const timer = setTimeout(
      () => {
        setFreed(resetsAt);
      },
      Date.parse(resetsAt) - Date.now(),
    );
    return () => {
      clearTimeout(timer);
    };
  }, [capped, resetsAt]);

  return (
    <Report
      result={result}
      timeUp={state?.timeUp ?? false}
      refused={refused && mockName(refused.level, refused.length)}
      unsent={
        unsent
          ? { level: unsent.level, length: paperLength(unsent.formId) }
          : refused
      }
      marking={
        capped && resetsAt && freed === resetsAt
          ? "free"
          : (marking?.at ?? "asked")
      }
      resetsAt={resetsAt}
      online={online}
      waking={waking}
      onRetry={() => {
        mark(id);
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
