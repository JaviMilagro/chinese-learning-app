// The way into HSK Speaking: its tab of the Test Me hub, and the screen at
// /test/speaking. The app shows both only where the section is open
// (docs/contracts/app.md, Open sections).

import { useEffect, type ReactNode } from "react";
import { useNavigate } from "react-router";
import { api } from "../../data/api";
import { useProfile } from "../../data/functions";
import { prefetchClips } from "../../lib/audio";
import { COMING_LATER } from "../../lib/format";
import { byId } from "../../lib/levels";
import { Button } from "../../ui/Button";
import { Notice } from "../../ui/focus";
import { Loading } from "../../ui/Loading";
import { Reload } from "../../ui/Reload";
import { useLeave } from "../../ui/useLeave";
import { Frame } from "./Frame";
import { Session } from "./Session";
import { hasSet, useSet } from "./sets";
import styles from "./speaking.module.css";
import { once } from "./Trouble";

// `later` is what the hub shows where the app has no set for the level.
export function SpeakingTab({
  level,
  later,
}: {
  level: number;
  later: ReactNode;
}) {
  const navigate = useNavigate();
  if (!hasSet(level)) return later;
  return (
    <section className={styles.card}>
      <p className={styles.quiet}>
        Repeat sentences, describe pictures and answer questions aloud.
      </p>
      <Button
        onClick={once(() => {
          void navigate("/test/speaking");
        })}
      >
        Practise speaking
      </Button>
    </section>
  );
}

// Until the feedback route exists.
function NoFeedbackYet({ title, capped }: { title: string; capped: boolean }) {
  const leave = useLeave("/test?tab=speaking");
  return (
    <Frame title={title} onBack={leave}>
      <Notice className={styles.notice}>
        {capped
          ? "Today's limit for recordings is used up. Practice opens again tomorrow."
          : "You finished the practice."}{" "}
        Feedback on your answers is not ready yet.
      </Notice>
    </Frame>
  );
}

function Practice({ level }: { level: number }) {
  const set = useSet(level);
  const leave = useLeave("/test?tab=speaking");
  const title = `${byId(level).label} Speaking`;
  // So that the sentences play without a connection.
  useEffect(() => {
    if (set) void prefetchClips(set.repeat.map((one) => one.audio));
  }, [set]);
  if (!hasSet(level) || !set)
    return (
      <Frame title={title} onBack={leave}>
        {!hasSet(level) ? (
          <p className={styles.quiet}>{COMING_LATER}</p>
        ) : set === null ? (
          <Reload>The practice could not be loaded.</Reload>
        ) : (
          <Loading />
        )}
      </Frame>
    );
  return (
    <Session
      set={set}
      send={api.transcribe}
      feedback={({ capped }) => <NoFeedbackYet title={title} capped={capped} />}
    />
  );
}

export function SpeakingScreen() {
  const level = useProfile()?.hskLevel;
  // Another level starts afresh.
  return level ? <Practice key={level} level={level} /> : <Loading />;
}
