// The mock at /test/mock/:length (docs/test-me.md §6), so far up to the end of
// Reading.
// The one under way is kept on the device, so that a reload returns to it.

import { useCallback, useEffect, useState } from "react";
import { Navigate, useParams } from "react-router";
import { useExamSession, useProfile } from "../../data/functions";
import { byId } from "../../lib/levels";
import { paperIds } from "../../lib/mocks";
import { Button } from "../../ui/Button";
import { ConfirmDialog } from "../../ui/ConfirmDialog";
import { Loading } from "../../ui/Loading";
import { ScreenHeader } from "../../ui/ScreenHeader";
import { SectionBackground } from "../../ui/SectionBackground";
import { useLeave } from "../../ui/useLeave";
import { useLoaded, WhenRead } from "../../ui/WhenRead";
import { Break } from "./Break";
import { Listening } from "./Listening";
import styles from "./mock.module.css";
import { nextForm, type Paper } from "./paper";
import { loadPaper } from "./papers";
import { Section } from "./Section";
import { TimeUp } from "./TimeUp";
import { begin, catchUp, restore, type Session } from "./session";

const HUB = "/test?tab=mock";
// The session kept, stamped with the tab that has it.
type Save = (session: (Session & { tab: string }) | null) => Promise<void>;

// One running mock for each device. The tab that opened it last has it: an
// older one stops, and writes no more.
function useOwnership(kept: unknown) {
  const [tab] = useState(() => crypto.randomUUID());
  const owner = (kept as { tab?: unknown } | null | undefined)?.tab;
  const [had, setHad] = useState(false);
  if (!had && owner === tab) setHad(true);
  return { tab, lost: had && owner !== tab };
}

export function Running({
  paper,
  initial,
  kept,
  save,
  onTake,
}: {
  paper: Paper;
  initial: Session;
  // What the device holds now.
  kept: unknown;
  save: Save;
  // Opens here what another tab has.
  onTake: () => void;
}) {
  const leave = useLeave(HUB);
  // The screen's own copy is the true one; the device's follows it.
  const [session, setSession] = useState(() =>
    catchUp(paper, initial, Date.now()),
  );
  const [leaving, setLeaving] = useState(false);
  const { tab, lost } = useOwnership(kept);
  // Set by leaving, which empties the device's copy.
  const [gone, setGone] = useState(false);
  useEffect(() => {
    if (!lost && !gone) void save({ ...session, tab });
  }, [session, tab, lost, gone, save]);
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
      ) : stage.at === "work" && stage.section === "reading" ? (
        <Section
          paper={paper}
          session={session}
          stage={stage}
          change={setSession}
          onExit={exit}
        />
      ) : (
        <>
          <ScreenHeader
            backLabel="Leave the mock"
            onBack={exit}
            title={stage.at === "work" ? "Writing" : "The mock is over"}
          />
          {stage.at === "done" && stage.timeUp && <TimeUp />}
          <p className={styles.note}>
            {stage.at === "work"
              ? "This section is not in the app yet."
              : "The result is not in the app yet."}
          </p>
        </>
      )}
      {leaving && (
        <ConfirmDialog
          title="Leave this mock?"
          confirmLabel="Leave"
          danger
          onCancel={() => {
            setLeaving(false);
          }}
          onConfirm={() => {
            setGone(true);
            void save(null).then(leave);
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
  onTake,
}: {
  level: number;
  length: "full" | "mini";
  kept: unknown;
  save: Save;
  onTake: () => void;
}) {
  const leave = useLeave(HUB);
  // As it was when the screen opened: what is saved later is the screen's own.
  const [first] = useState(kept);
  const keptId = (first as Partial<Session> | null)?.formId;
  const next = nextForm(paperIds(level, length), []);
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
              onTake={onTake}
            />
          );
        const title = length === "full" ? "Full mock" : "Mini mock";
        return (
          <>
            <ScreenHeader
              backLabel="Back to Test Me"
              onBack={leave}
              label={byId(level).label}
              labelLang="en"
              title={title}
            />
            <Button
              onClick={(clicks) => {
                if (clicks >= 2) return;
                // Another tab began one meanwhile: that one, not a second.
                if (kept !== null && kept !== first) onTake();
                else setStarted(begin(paper, crypto.randomUUID(), "paper"));
              }}
            >
              Start Listening
            </Button>
          </>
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
  // Counts the times this tab took the mock back, each reading it afresh.
  const [taken, setTaken] = useState(0);
  if (length !== "full" && length !== "mini")
    return <Navigate to={HUB} replace />;
  return (
    <SectionBackground section="testme">
      {level && kept !== undefined ? (
        <Loader
          key={`${length}/${String(taken)}`}
          level={level}
          length={length}
          kept={kept}
          save={save}
          onTake={() => {
            setTaken(taken + 1);
          }}
        />
      ) : (
        <Loading />
      )}
    </SectionBackground>
  );
}
