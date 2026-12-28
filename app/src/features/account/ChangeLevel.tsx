// The level picker and its locked levels (docs/account.md §3.5 and §4;
// design/ProfileLevels). A locked level offers its words only: there is no mock
// button here and no placement test yet.

import { useState } from "react";
import { Link } from "react-router";
import { setLevel, useProfile, type Profile } from "../../data/functions";
import { CONTENT_MAX_LEVEL } from "../../lib/config";
import { COMING_LATER, count, laterFrom, lockHint } from "../../lib/format";
import { canSwitchTo, find, levels, levelState } from "../../lib/levels";
import type { HskLevel } from "../../lib/levels";
import { statusTone, toneVariables } from "../../lib/theme";
import { Unsaved } from "../../lib/unsaved";
import { Button } from "../../ui/Button";
import { useMessage } from "../../ui/focus";
import { Loading } from "../../ui/Loading";
import { ScreenHeader } from "../../ui/ScreenHeader";
import { SectionBackground } from "../../ui/SectionBackground";
import { Sheet } from "../../ui/Sheet";
import { useToast } from "../../ui/Toast";
import { useLeave } from "../../ui/useLeave";
import styles from "./levels.module.css";
import { nextToStudy, passKeptFor } from "./nextLevel";

type Standing = "current" | "open" | "locked";

const PILLS: Record<Standing, string> = {
  current: "Current",
  open: "Open",
  locked: "Locked",
};

interface Learner {
  level: number;
  highest: number;
}

// Filled for the current one, green for an open one, grey with a lock for the rest
// (design/ProfileLevels).
const TONES: Record<Standing, Record<string, string> | undefined> = {
  current: undefined,
  open: toneVariables(statusTone.mastered),
  locked: toneVariables(statusTone.new),
};

const Icon = ({ standing }: { standing: Standing }) => (
  <span aria-hidden="true" className={styles.icon}>
    <svg width="16" height="16" viewBox="0 0 24 24">
      {standing === "locked" ? (
        <>
          <rect x="5" y="11" width="14" height="10" rx="2.5" />
          <path d="M8 11V7a4 4 0 0 1 8 0v4" />
        </>
      ) : (
        <path d="M5 12.5l4.5 4.5L19 7.5" />
      )}
    </svg>
  </span>
);

function standingOf(id: number, { level, highest }: Learner): Standing {
  if (id === level) return "current";
  return canSwitchTo(id, { hskLevel: level, highestUnlocked: highest })
    ? "open"
    : "locked";
}

function subtitle(option: HskLevel, standing: Standing, highest: number) {
  if (standing === "current") return `Practise ${option.label} and below`;
  if (standing === "open") return "Unlocked · tap to switch";
  // Passed for, and waiting for its lessons.
  if (passKeptFor(option.id, highest))
    return `${COMING_LATER} · your pass is kept`;
  return lockHint(option.id, highest);
}

// The first level without lessons has its own row, which leads to its words.
// Those above it are one line.
const ROWS = levels.slice(0, CONTENT_MAX_LEVEL + 1);
const REST = find(CONTENT_MAX_LEVEL + 2);

// Moving to an unlocked level is free, and asked once.
function SwitchSheet({
  target,
  learner,
  onSwitch,
  onClose,
}: {
  target: HskLevel;
  learner: Learner;
  onSwitch: () => void;
  onClose: () => void;
}) {
  const up = target.id > learner.level;
  const current = find(learner.level)?.label;
  const highest = find(learner.highest)?.label;
  return (
    <Sheet
      title={`${up ? "Switch back to" : "Move down to"} ${target.label}?`}
      onClose={onClose}
    >
      <p className={styles.said}>
        {up
          ? `You already unlocked up to ${String(highest)}. Switching back is free and takes effect right away.`
          : `Moving down is free and keeps your ${String(highest)} unlock, review history and saved words safe.`}
      </p>
      <div className={styles.answers}>
        <Button variant="neutral" onClick={onClose}>
          Keep {current}
        </Button>
        <Button onClick={onSwitch}>Switch to {target.label}</Button>
      </div>
    </Sheet>
  );
}

// Never a dead end: why the level is closed, and its words where the preview
// has them.
function LockedSheet({
  target,
  highest,
  onClose,
}: {
  target: HskLevel;
  highest: number;
  onClose: () => void;
}) {
  const later = levelState(target.id, highest) === "coming_later";
  // The preview shows the next level that cannot be studied, no other.
  const previewed = target.id === nextToStudy(highest).id;
  return (
    <Sheet
      title={`${target.label} is ${later ? "coming later" : "locked"}`}
      onClose={onClose}
    >
      <p className={styles.said}>
        {later
          ? previewed
            ? "Its lessons are not in the app yet. You can look through its words."
            : "Its lessons are not in the app yet."
          : `${lockHint(target.id, highest)}${previewed ? ", or preview its words first." : "."}`}
      </p>
      {previewed && (
        <Link to="/profile/preview" className={styles.action}>
          Preview {target.label}
        </Link>
      )}
    </Sheet>
  );
}

function Levels({ learner }: { learner: Learner }) {
  const [asked, setAsked] = useState<HskLevel | null>(null);
  const [toast, say] = useToast();
  const [problem, report] = useMessage();
  const close = () => {
    setAsked(null);
  };
  // Another tab may have switched to the level that is being asked about.
  if (asked?.id === learner.level) close();
  async function switchTo(target: HskLevel) {
    close();
    report(null);
    try {
      // Kept and sent later when there is no connection.
      await setLevel(target.id);
      say(`Switched to ${target.label} · Ready to practise`);
    } catch (error) {
      // The app has said a change that could not be saved.
      if (!(error instanceof Unsaved))
        report("That did not work. Please try again.");
    }
  }
  return (
    <>
      <ul className={styles.list} aria-label="HSK 3.0 levels">
        {ROWS.map((option) => {
          const standing = standingOf(option.id, learner);
          // Its subtitle says "Coming later": no lock holds it back.
          const later =
            levelState(option.id, learner.highest) === "coming_later";
          return (
            <li key={option.id}>
              <button
                type="button"
                className={`${String(styles.row)} ${String(styles[standing])}`}
                style={TONES[standing]}
                aria-current={standing === "current" || undefined}
                aria-haspopup={standing === "current" ? undefined : "dialog"}
                onClick={() => {
                  report(null);
                  // Behind a sheet it is neither seen nor heard.
                  say(null);
                  if (standing !== "current") setAsked(option);
                }}
              >
                <Icon standing={standing} />
                <span className={styles.about}>
                  <span>
                    <span className={styles.label}>{option.label}</span>{" "}
                    <span className={styles.words}>
                      {count(option.cumulativeWords)} words
                    </span>
                  </span>{" "}
                  <span
                    className={
                      // The one a mock would open next stands out.
                      standing === "locked" &&
                      option.id === learner.highest + 1 &&
                      !later
                        ? styles.next
                        : styles.sub
                    }
                  >
                    {subtitle(option, standing, learner.highest)}
                  </span>
                </span>
                {!later && (
                  <>
                    {" "}
                    <span className={styles.pill}>{PILLS[standing]}</span>
                  </>
                )}
              </button>
            </li>
          );
        })}
        {REST && <li className={styles.later}>{laterFrom(REST.id)}</li>}
      </ul>
      {problem}
      {toast}
      {asked &&
        (standingOf(asked.id, learner) === "locked" ? (
          <LockedSheet
            target={asked}
            highest={learner.highest}
            onClose={close}
          />
        ) : (
          <SwitchSheet
            target={asked}
            learner={learner}
            onSwitch={() => void switchTo(asked)}
            onClose={close}
          />
        ))}
    </>
  );
}

// The level is set since onboarding, which the guard asks for.
const learnerOf = ({ hskLevel, highestUnlockedLevel }: Profile): Learner => ({
  level: hskLevel ?? 1,
  highest: highestUnlockedLevel ?? hskLevel ?? 1,
});

export function ChangeLevel() {
  const profile = useProfile();
  const back = useLeave("/profile");
  const learner = profile && learnerOf(profile);
  return (
    <SectionBackground section="account">
      <div className={styles.page}>
        <ScreenHeader
          label="级别 · jíbié"
          title="Your HSK level"
          backLabel="Back"
          onBack={back}
        />
        {learner ? <Levels learner={learner} /> : <Loading />}
      </div>
    </SectionBackground>
  );
}
