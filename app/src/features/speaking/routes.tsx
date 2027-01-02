// The way into HSK Speaking: its tab of the Test Me hub, and the screen at
// /test/speaking. The app shows both only where the section is open
// (docs/contracts/app.md, Open sections).

import { useEffect, useState, type ReactNode } from "react";
import { useNavigate } from "react-router";
import { api } from "../../data/api";
import { useProfile } from "../../data/functions";
import { useWaking, WAKING } from "../../data/open";
import { prefetchClips } from "../../lib/audio";
import { COMING_LATER } from "../../lib/format";
import { byId } from "../../lib/levels";
import { Button } from "../../ui/Button";
import { Loading } from "../../ui/Loading";
import { Reload } from "../../ui/Reload";
import { useNeverShown } from "../../lib/update";
import { useLeave } from "../../ui/useLeave";
import { Feedback } from "./Feedback";
import { Frame } from "./Frame";
import { Session } from "./Session";
import { hasSet, useSet } from "./sets";
import styles from "./speaking.module.css";
import { once } from "../../lib/once";

// `later` is what the hub shows where the app has no set for the level.
export function SpeakingTab({
  level,
  later,
}: {
  level: number;
  later: ReactNode;
}) {
  const navigate = useNavigate();
  const waking = useWaking(hasSet(level));
  if (!hasSet(level)) return later;
  return (
    <section className={styles.card}>
      <p className={styles.quiet}>
        Repeat sentences, describe pictures and answer questions aloud.
      </p>
      {waking ? (
        <p role="status" className={styles.quiet}>
          {WAKING}
        </p>
      ) : (
        <Button
          onClick={once(() => {
            void navigate("/test/speaking");
          })}
        >
          Practise speaking
        </Button>
      )}
    </section>
  );
}

function Practice({ level }: { level: number }) {
  const set = useSet(level);
  // Raised for another practice.
  const [round, setRound] = useState(0);
  const leave = useLeave("/test?tab=speaking");
  const title = `${byId(level).label} Speaking`;
  // So that the sentences play without a connection.
  useEffect(() => {
    if (set) void prefetchClips(set.repeat.map((one) => one.audio));
  }, [set]);
  useNeverShown(set === null);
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
      key={round}
      set={set}
      send={api.transcribe}
      feedback={(attempt) => (
        <Feedback
          attempt={attempt}
          onAgain={() => {
            setRound(round + 1);
          }}
        />
      )}
    />
  );
}

export function SpeakingScreen() {
  const level = useProfile()?.hskLevel;
  // Another level starts afresh.
  return level ? <Practice key={level} level={level} /> : <Loading />;
}
