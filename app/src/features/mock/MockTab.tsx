// The HSK Mock tab of the Test Me hub (docs/test-me.md §1, §4): a full or a
// mini mock of the level, the way back to the one under way, and the last one.

import { useNavigate, useSearchParams } from "react-router";
import { useExamSession, useLatestResult } from "../../data/functions";
import {
  COMING_LATER,
  examSummary,
  passRule,
  scoreOutOf,
} from "../../lib/format";
import { byId } from "../../lib/levels";
import { hasMock, paperIds } from "../../lib/mocks";
import { resultTone } from "../../lib/theme";
import { Button } from "../../ui/Button";
import { CardLink } from "../../ui/CardLink";
import styles from "./mock.module.css";
import { SECTIONS } from "./results/partNames";
import type { Session } from "./session";

type Length = "full" | "mini";

const NAMES = { full: "full mock", mini: "mini mock" };

// The mock under way on this device, by its paper's name, "hsk2-full-1".
function useRunning() {
  const [kept] = useExamSession();
  const formId = (kept as Partial<Session> | null | undefined)?.formId;
  const [, level, length] =
    /^hsk(\d)-(full|mini)-/.exec(typeof formId === "string" ? formId : "") ??
    [];
  return length
    ? { level: Number(level), length: length as Length }
    : undefined;
}

function Last({ level }: { level: number }) {
  const last = useLatestResult("mock", level);
  if (!last) return null;
  const { exam, label } = byId(level);
  const { total } = last;
  return (
    <CardLink
      to={`/test/mock/results/${last.id}`}
      icon={<span className={styles.total}>{total ?? "…"}</span>}
      // The tile has no border to colour.
      tone={
        total === null
          ? undefined
          : { ...resultTone(exam, total), border: "transparent" }
      }
      title={`Last ${label} ${NAMES[last.length === "mini" ? "mini" : "full"]}`}
      text={
        total === null
          ? "Writing is not marked yet"
          : `${scoreOutOf(exam, total)} · Estimated`
      }
    />
  );
}

function Offered({ level }: { level: number }) {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const running = useRunning();
  const { exam, label } = byId(level);
  const summaries = {
    full: examSummary(exam.sections, exam.transferMin),
    mini: examSummary(exam.miniSections ?? [], 0),
  };
  const lengths = (["full", "mini"] as const).filter(
    (length) => paperIds(level, length).length > 0,
  );
  const length =
    lengths.find((one) => one === params.get("length")) ?? lengths[0] ?? "full";
  const open = (to: Length) => (clicks: number) => {
    // A second click would open it twice.
    if (clicks < 2) void navigate(`/test/mock/${to}`);
  };
  // One at a time: it is finished or left before another begins.
  if (running)
    return (
      <section className={styles.card}>
        <h2 className={styles.name}>Mock under way</h2>
        <p className={styles.summary}>
          {byId(running.level).label} {NAMES[running.length]}
        </p>
        <Button onClick={open(running.length)}>Continue your mock</Button>
      </section>
    );
  const rule = passRule(exam);
  const parts = length === "full" ? exam.sections : (exam.miniSections ?? []);
  return (
    <>
      <section className={styles.card}>
        <h2 className={styles.name}>
          {label} · {NAMES[length]}
        </h2>
        <p className={styles.summary}>
          {summaries[length]} ·{" "}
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
                  // As it is by now, and in place, so that Back leaves the hub.
                  const next = new URLSearchParams(window.location.search);
                  next.set("length", one);
                  setParams(next, { replace: true });
                }}
              >
                <strong>{one === "full" ? "Full" : "Mini (~¼)"}</strong>
                <span>{summaries[one]}</span>
              </button>
            ))}
          </div>
        )}
        <p className={styles.rule}>
          <span>{rule.label}</span> <strong>{rule.value}</strong>
        </p>
        <Button onClick={open(length)}>
          Start {label} {NAMES[length]}
        </Button>
      </section>
      <Last level={level} />
    </>
  );
}

export function MockTab({ level }: { level: number }) {
  // A level with no paper in the app has nothing to start.
  if (!hasMock(level))
    return (
      <section className={styles.card}>
        <p className={styles.summary}>{COMING_LATER}</p>
      </section>
    );
  return <Offered key={level} level={level} />;
}
