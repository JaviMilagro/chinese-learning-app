// The HSK Mock tab of the Test Me hub (docs/test-me.md §1, §4): a full or a
// mini mock of the level, the way back to the one under way, and the last one.

import { useCallback, useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import {
  useExamSession,
  useLatestResult,
  useMockResult,
  useWaitingMock,
} from "../../data/functions";
import {
  COMING_LATER,
  examSummary,
  passRule,
  scoreOutOf,
} from "../../lib/format";
import { byId, mockName } from "../../lib/levels";
import { hasMock, paperIds, paperLength } from "../../lib/mocks";
import { resultTone } from "../../lib/theme";
import { Button } from "../../ui/Button";
import { CardLink } from "../../ui/CardLink";
import { Replay } from "../../ui/Replay";
import { useLoaded, WhenRead } from "../../ui/WhenRead";
import styles from "./mock.module.css";
import { MOCK_NAMES } from "./paper";
import { loadPaper } from "./papers";
import { useOnline } from "../../ui/useOnline";
import { useMarking } from "./results/marking";
import { SECTIONS } from "./results/partNames";
import { restore, type Session } from "./session";

// The mock under way on this device, as the mock's own screen would take it up.
// A kept copy it would not take up is dropped: `lost` where the learner is to be
// told, since its paper is gone or changed. Undefined while looked into.
function useUnderWay() {
  const [kept, save] = useExamSession();
  const stored = kept as Partial<Session> | null | undefined;
  const formId = typeof stored?.formId === "string" ? stored.formId : undefined;
  // A copy of a mock already in the outbox, or scored, is none under way.
  const handedIn = useMockResult(stored?.resultId ?? "");
  const load = useCallback(
    async () => ({ paper: formId ? await loadPaper(formId) : undefined }),
    [formId],
  );
  const read = useLoaded(load);
  const [lost, setLost] = useState(false);
  const found =
    typeof read === "object" && !handedIn
      ? restore(kept, () => read.paper)
      : null;
  const old = typeof read === "object" && formId !== undefined && !found;
  if (old && !handedIn && !lost) setLost(true);
  useEffect(() => {
    // One that will not go is looked past all the same.
    if (old) save(null).catch(() => {});
  }, [old, save]);
  if (read === undefined || kept === undefined) return undefined;
  if (read === "failed") return read;
  return { form: found?.paper.form, lost };
}

function Last({ level }: { level: number }) {
  const waiting = useWaitingMock(level);
  const last = useLatestResult("mock", level);
  const at = useMarking(last?.total === null ? last.id : undefined)?.at;
  const marking = useOnline() && (at === "asked" || at === "marking");
  const { exam } = byId(level);
  // One still to be sent is newer than every result read.
  if (waiting)
    return (
      <CardLink
        to={`/test/mock/results/${waiting.id}`}
        icon={<Replay />}
        title={`Last ${mockName(level, paperLength(waiting.formId))}`}
        text="Waiting to be sent"
      />
    );
  if (!last) return null;
  const { total } = last;
  return (
    <CardLink
      to={`/test/mock/results/${last.id}`}
      icon={<Replay />}
      // The tile has no border to colour.
      tone={
        total === null
          ? undefined
          : { ...resultTone(exam, total), border: "transparent" }
      }
      title={`Last ${mockName(level, last.length === "mini" ? "mini" : "full")}`}
      text={
        total !== null
          ? `${scoreOutOf(exam, total)} · Estimated`
          : marking
            ? "Writing is being marked…"
            : "Writing is not marked yet"
      }
    />
  );
}

// Changes one pick in the address, as the hub does.
type Change = (
  name: string,
  pick: (asked: string | null) => string | null,
) => void;

function Offered({ level, change }: { level: number; change: Change }) {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { exam, label } = byId(level);
  const lengths = (["full", "mini"] as const).filter(
    (length) => paperIds(level, length).length > 0,
  );
  const length =
    lengths.find((one) => one === params.get("length")) ?? lengths[0] ?? "full";
  const parts = length === "full" ? exam.sections : (exam.miniSections ?? []);
  const rule = passRule(exam);
  return (
    <>
      <section className={styles.card}>
        <h2 className={styles.name}>
          {label} · {MOCK_NAMES[length]}
        </h2>
        <p className={styles.summary}>
          {/* Only a full mock has a pause for the answer sheet. */}
          {examSummary(parts, length === "full" ? exam.transferMin : 0)} ·{" "}
          {parts.map((one) => SECTIONS[one.id]).join(", ")}
        </p>
        {lengths.length > 1 && (
          <div role="group" aria-label="Mock length" className={styles.lengths}>
            {lengths.map((one) => (
              <button
                key={one}
                type="button"
                className={styles.length}
                aria-pressed={one === length}
                onClick={() => {
                  change("length", () => one);
                }}
              >
                {one === "full" ? "Full" : "Mini"}
              </button>
            ))}
          </div>
        )}
        <p className={styles.rule}>
          <span>{rule.label}</span> <strong>{rule.value}</strong>
        </p>
        <Button
          onClick={(clicks) => {
            // A second click would open it twice.
            if (clicks < 2) void navigate(`/test/mock/${length}`);
          }}
        >
          Start {mockName(level, length)}
        </Button>
      </section>
      <Last level={level} />
    </>
  );
}

export function MockTab({ level, change }: { level: number; change: Change }) {
  const navigate = useNavigate();
  return (
    <WhenRead value={useUnderWay()} failure="The mock could not be loaded.">
      {({ form, lost }) => {
        // One at a time: it is finished or left before another begins.
        if (form)
          return (
            <section className={styles.card}>
              <h2 className={styles.name}>Mock under way</h2>
              <p className={styles.summary}>
                {mockName(form.level, form.length)}
              </p>
              <Button
                onClick={(clicks) => {
                  if (clicks < 2) void navigate(`/test/mock/${form.length}`);
                }}
              >
                Continue your mock
              </Button>
            </section>
          );
        return (
          <>
            {lost && (
              <p role="status" className={styles.note}>
                The mock you had begun is no longer in the app.
              </p>
            )}
            {hasMock(level) ? (
              <Offered level={level} change={change} />
            ) : (
              <section className={styles.card}>
                <p className={styles.summary}>{COMING_LATER}</p>
              </section>
            )}
          </>
        );
      }}
    </WhenRead>
  );
}
