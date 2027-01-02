// The mock at /test/mock/:length (docs/test-me.md §6).
// The one under way is kept on the device, so that a reload returns to it.

import { useCallback, useEffect, useState } from "react";
import { Navigate, useParams } from "react-router";
import {
  takeExam,
  useExamSession,
  useMockResult,
  useProfile,
  useSatForms,
} from "../../data/functions";
import { paperIds } from "../../lib/mocks";
import { Button } from "../../ui/Button";
import { ConfirmDialog } from "../../ui/ConfirmDialog";
import { Loading } from "../../ui/Loading";
import { ScreenHeader } from "../../ui/ScreenHeader";
import { SectionBackground } from "../../ui/SectionBackground";
import { useLeave } from "../../ui/useLeave";
import { useLoaded, WhenRead } from "../../ui/WhenRead";
import { Break } from "./Break";
import { HandIn } from "./HandIn";
import { Intro } from "./Intro";
import { Listening } from "./Listening";
import styles from "./mock.module.css";
import { nextForm, type Paper } from "./paper";
import { loadPaper } from "./papers";
import { Section } from "./Section";
import { begin, catchUp, restore, type Session } from "./session";

const HUB = "/test?tab=mock";
// The session kept, stamped with the tab that has it. `heldBy`: the tab has had
// it, and nothing is stored or dropped if another has taken it since.
type Save = (
  session: (Session & { tab: string }) | null,
  heldBy?: string,
) => Promise<void>;

// One running mock for each device. The tab that opened it last has it: an
// older one stops, and writes no more.
// `taken`: the id the device's copy was stamped with as this screen opened.
function useOwnership(kept: unknown, taken: string | undefined) {
  const [tab] = useState(() => taken ?? crypto.randomUUID());
  const owner = (kept as { tab?: unknown } | null | undefined)?.tab;
  const [had, setHad] = useState(taken !== undefined);
  if (!had && owner === tab) setHad(true);
  return { tab, had, lost: had && owner !== tab };
}

export function Running({
  paper,
  initial,
  kept,
  save,
  taken,
  onTake,
}: {
  paper: Paper;
  initial: Session;
  // What the device holds now.
  kept: unknown;
  save: Save;
  taken?: string | undefined;
  // Opens here what another tab has.
  onTake: () => void;
}) {
  const leave = useLeave(HUB);
  // The screen's own copy is the true one; the device's follows it.
  const [session, setSession] = useState(() =>
    catchUp(paper, initial, Date.now()),
  );
  const [leaving, setLeaving] = useState(false);
  const { tab, had, lost } = useOwnership(kept, taken);
  const heldBy = had ? tab : undefined;
  // Set by leaving or handing in, which empties the device's copy.
  const [gone, setGone] = useState(false);
  // The same function at each drawing: the hand-in starts again with another.
  const drop = useCallback(() => {
    setGone(true);
    return save(null, heldBy);
  }, [save, heldBy]);
  useEffect(() => {
    if (!lost && !gone) void save({ ...session, tab }, heldBy);
  }, [session, tab, heldBy, lost, gone, save]);
  const { stage } = session;
  const exit = () => {
    setLeaving(true);
  };
  if (lost && !gone)
    return (
      <>
        <ScreenHeader
          backLabel="Back to Test Me"
          onBack={leave}
          title="Open in another tab"
        />
        <p className={styles.note}>
          This mock was taken up or left in another tab.
        </p>
        <Button onClick={onTake}>Continue here</Button>
      </>
    );
  return (
    <>
      {stage.at === "listening" ? (
        <Listening
          // Each item starts its own player.
          key={stage.step}
          paper={paper}
          session={session}
          stage={stage}
          change={setSession}
          onExit={exit}
        />
      ) : stage.at === "break" ? (
        <Break paper={paper} stage={stage} change={setSession} onExit={exit} />
      ) : stage.at === "work" ? (
        <Section
          paper={paper}
          session={session}
          stage={stage}
          change={setSession}
          onExit={exit}
        />
      ) : (
        <HandIn
          paper={paper}
          session={session}
          timeUp={stage.timeUp ?? false}
          drop={drop}
          onBack={leave}
        />
      )}
      {/* A mock the clock has handed in has nothing left to leave. */}
      {leaving && stage.at !== "done" && (
        <ConfirmDialog
          title="Leave this mock?"
          confirmLabel="Leave"
          danger
          onCancel={() => {
            setLeaving(false);
          }}
          onConfirm={() => {
            // A copy that will not go must not hold the learner here.
            void drop()
              .catch(() => undefined)
              .then(leave);
          }}
        >
          <p>Your progress won’t be scored.</p>
        </ConfirmDialog>
      )}
    </>
  );
}

// The paper of the mock under way, or else the one to sit.
function Loader({
  level,
  length,
  kept,
  save,
  taken,
  onTake,
}: {
  level: number;
  length: "full" | "mini";
  kept: unknown;
  save: Save;
  taken: string | undefined;
  onTake: () => void;
}) {
  const leave = useLeave(HUB);
  // As it was when the screen opened: what is saved later is the screen's own.
  // A copy of a mock already in the outbox, or scored, is no mock under way.
  const stored = kept as Partial<Session> | null;
  const handedIn = useMockResult(stored?.resultId ?? "");
  const [old] = useState(() => (handedIn ? stored?.resultId : undefined));
  const [first] = useState(old ? null : kept);
  useEffect(() => {
    // One that will not go is passed over all the same.
    if (old) save(null).catch(() => {});
  }, [old, save]);
  const keptId = (first as Partial<Session> | null)?.formId;
  // The paper sat least often. As it was when the screen opened: handing this
  // one in must not change it.
  const sat = useSatForms(level);
  const [next] = useState(() => nextForm(paperIds(level, length), sat ?? []));
  const load = useCallback(async () => {
    const running = keptId ? await loadPaper(keptId) : undefined;
    const found = restore(first, (id) =>
      running?.form.formId === id ? running : undefined,
    );
    return found ?? { paper: next ? await loadPaper(next) : undefined };
  }, [first, keptId, next]);
  const [started, setStarted] = useState<Session>();
  return (
    <WhenRead value={useLoaded(load)} failure="The mock could not be loaded.">
      {({ paper, ...found }) => {
        if (!paper) return <Navigate to={HUB} replace />;
        const session = "session" in found ? found.session : started;
        if (session)
          return (
            <Running
              paper={paper}
              initial={session}
              kept={kept}
              save={save}
              // A mock begun here was not there to be taken.
              taken={"session" in found ? taken : undefined}
              onTake={onTake}
            />
          );
        return (
          <Intro
            paper={paper}
            onBack={leave}
            onBegin={(delivery) => {
              // Another tab began one meanwhile: that one, not a second.
              const under = kept as Partial<Session> | null;
              if (under && kept !== first && under.resultId !== old) onTake();
              else setStarted(begin(paper, crypto.randomUUID(), delivery));
            }}
          />
        );
      }}
    </WhenRead>
  );
}

export function Mock() {
  const { length } = useParams();
  const profileLevel = useProfile()?.hskLevel;
  // As it was when the screen opened: a level changed meanwhile, here or on
  // another device, leaves the running mock alone.
  const [level, setLevel] = useState(profileLevel);
  if (!level && profileLevel) setLevel(profileLevel);
  const [kept, save] = useExamSession();
  // Counts the times this tab took the mock back.
  const [takes, setTakes] = useState(0);
  // Each time, and as the screen opens, the mock is taken before it is read: what
  // this tab has in memory may be older than what the device holds.
  const [tab] = useState(() => crypto.randomUUID());
  const [took, setTook] = useState<{ takes: number; tab?: string }>();
  useEffect(() => {
    let left = false;
    const done = (had: boolean) => {
      if (!left) setTook(had ? { takes, tab } : { takes });
    };
    // A device that will not write still shows what it has.
    takeExam(tab).then(done, () => {
      done(false);
    });
    return () => {
      left = true;
    };
  }, [takes, tab]);
  if (length !== "full" && length !== "mini")
    return <Navigate to={HUB} replace />;
  return (
    <SectionBackground section="testme">
      {level && kept !== undefined && took?.takes === takes ? (
        <Loader
          key={`${length}/${String(takes)}`}
          level={level}
          length={length}
          kept={kept}
          save={save}
          taken={took.tab}
          onTake={() => {
            setTakes(takes + 1);
          }}
        />
      ) : (
        <Loading />
      )}
    </SectionBackground>
  );
}
