// The mock at /test/mock/:length (docs/test-me.md §6), so far up to the end of
// Listening.
// The one under way is kept on the device, so that a reload returns to it.

import { useCallback, useEffect, useState } from "react";
import { Navigate, useParams } from "react-router";
import { useExamSession, useProfile } from "../../data/functions";
import { byId } from "../../lib/levels";
import { Button } from "../../ui/Button";
import { ConfirmDialog } from "../../ui/ConfirmDialog";
import { Loading } from "../../ui/Loading";
import { ScreenHeader } from "../../ui/ScreenHeader";
import { SectionBackground } from "../../ui/SectionBackground";
import { useLeave } from "../../ui/useLeave";
import { useLoaded, WhenRead } from "../../ui/WhenRead";
import { Listening } from "./Listening";
import styles from "./mock.module.css";
import { nextForm, type Paper } from "./paper";
import { loadPaper, paperIds } from "./papers";
import { begin, catchUp, restore, type Session } from "./session";

const HUB = "/test?tab=mock";
type Save = (session: Session | null) => Promise<void>;

export function Running({
  paper,
  initial,
  save,
}: {
  paper: Paper;
  initial: Session;
  save: Save;
}) {
  const leave = useLeave(HUB);
  // The screen's own copy is the true one; the device's follows it.
  const [session, setSession] = useState(() =>
    catchUp(paper, initial, Date.now()),
  );
  const [leaving, setLeaving] = useState(false);
  const change = useCallback((to: (session: Session) => Session) => {
    setSession(to);
  }, []);
  useEffect(() => {
    void save(session);
  }, [session, save]);
  const { stage } = session;
  return (
    <>
      {stage.at === "listening" ? (
        <Listening
          // Each item starts its own player.
          key={stage.step}
          paper={paper}
          session={session}
          stage={stage}
          change={change}
          onExit={() => {
            setLeaving(true);
          }}
        />
      ) : (
        <>
          <ScreenHeader
            backLabel="Leave the mock"
            onBack={() => {
              setLeaving(true);
            }}
            title="Listening is over"
          />
          <p className={styles.note}>
            The next sections are not in the app yet.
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
}: {
  level: number;
  length: "full" | "mini";
  kept: unknown;
  save: Save;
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
          return <Running paper={paper} initial={session} save={save} />;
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
                if (clicks < 2)
                  setStarted(begin(paper, crypto.randomUUID(), "paper"));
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
  const level = useProfile()?.hskLevel;
  const [kept, save] = useExamSession();
  if (length !== "full" && length !== "mini")
    return <Navigate to={HUB} replace />;
  return (
    <SectionBackground section="testme">
      {level && kept !== undefined ? (
        <Loader level={level} length={length} kept={kept} save={save} />
      ) : (
        <Loading />
      )}
    </SectionBackground>
  );
}
