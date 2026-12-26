// docs/account.md §3.2–3.3 and §8; design/Onboarding and OnboardingLevel. The
// step is in the address, so Back leads from the level to the name.

import { useRef, useState, type ReactNode, type SubmitEvent } from "react";
import { Navigate, useNavigate, useSearchParams } from "react-router";
import {
  completeOnboarding,
  saveName,
  signOut,
  useAuthUser,
} from "../../data/account";
import { useProfile } from "../../data/functions";
import { count } from "../../lib/format";
import { byId, rangeLabel, selectable } from "../../lib/levels";
import { CONTENT_MAX_LEVEL } from "../../lib/config";
import { MAX_NAME_LENGTH, validateDisplayName } from "../../lib/profile";
import { Button } from "../../ui/Button";
import { CloseButton } from "../../ui/CloseButton";
import { useMessage, useScreenHeading } from "../../ui/focus";
import { Loading } from "../../ui/Loading";
import { ProgressHeader } from "../../ui/ProgressHeader";
import { SectionBackground } from "../../ui/SectionBackground";
import { WordRow } from "../../ui/WordRow";
import styles from "./account.module.css";
import { LEVEL_TEXT } from "./levelText";
import { Settled } from "./Settled";
import { useOnline } from "./useOnline";

const LEVELS = selectable({ highestUnlockedLevel: CONTENT_MAX_LEVEL });
const NEXT_LATER = byId(CONTENT_MAX_LEVEL + 1).label;

function Page({
  swapped,
  children,
}: {
  // A step that has taken the other's place.
  swapped: boolean;
  children: ReactNode;
}) {
  return (
    <SectionBackground section="account" art="onboarding">
      <Settled swapped={swapped} className={styles.content}>
        {children}
      </Settled>
    </SectionBackground>
  );
}

// The last failure keeps its room while another try is on its way, so that
// nothing under the finger moves, and is not seen or heard meanwhile.
const Said = ({
  sending,
  children,
}: {
  sending: boolean;
  children: ReactNode;
}) => (
  <div
    className={styles.said}
    style={sending ? { visibility: "hidden" } : undefined}
  >
    {children}
  </div>
);

// That it is saving, or why it cannot.
const Status = ({ sending }: { sending: boolean }) => {
  const online = useOnline();
  return (
    <p role="status" className={styles.status}>
      {sending
        ? "Saving…"
        : !online && "Connect to save your profile and start."}
    </p>
  );
};

function NameStep({
  saved,
  onSaved,
}: {
  saved: string;
  onSaved: (name: string) => void;
}) {
  const { givenName } = useAuthUser();
  const navigate = useNavigate();
  const online = useOnline();
  const [typed, setTyped] = useState<string>();
  const [sending, setSending] = useState(false);
  const [message, say] = useMessage();
  const heading = useScreenHeading("Your name");
  const input = useRef<HTMLInputElement>(null);
  // A learner who stopped half way sees the name they gave.
  const name = typed ?? (saved || givenName);
  // Where the name in the box came from.
  const fromGoogle = !saved && givenName !== "";
  const source =
    typed !== undefined ? "Edited" : fromGoogle ? "From Google" : "Required";
  const valid = validateDisplayName(name);

  async function save(event: SubmitEvent) {
    event.preventDefault();
    if (valid === null || sending || !online) return;
    setSending(true);
    try {
      await saveName(valid);
      onSaved(valid);
      // Only from here: whoever has moved on is not fetched back.
      if (location.pathname === "/onboarding") await navigate("?step=level");
    } catch {
      say("Your name was not saved. Try again.");
      setSending(false);
    }
  }

  return (
    <Page swapped={saved !== ""}>
      <ProgressHeader
        label="GETTING STARTED"
        count="Step 1 of 2"
        current={1}
        total={2}
        backLabel="Back to sign-in"
        onBack={() => {
          // Not while the name is on its way.
          if (!sending) void signOut();
        }}
      />
      <div className={styles.intro}>
        <span className={styles.hello}>
          <span lang="zh-CN">欢迎</span> · <span lang="zh-Latn">huānyíng</span>
        </span>
        <h1 ref={heading} tabIndex={-1} className={styles.title}>
          What should we call you?
        </h1>
        <p className={styles.lead}>
          {fromGoogle
            ? "We pre-filled this from your Google account. Edit it if you prefer a nickname."
            : "We use this only to greet you."}
        </p>
      </div>
      <form className={styles.fill} onSubmit={(event) => void save(event)}>
        <div className={styles.card}>
          <div className={styles.labelRow}>
            <label htmlFor="display-name">Display name</label>
            {(typed !== undefined || !saved) && (
              <span className={styles.pill}>{source}</span>
            )}
          </div>
          <div className={styles.nameField}>
            <input
              ref={input}
              id="display-name"
              className={styles.input}
              autoComplete="given-name"
              placeholder="Your first name"
              value={name}
              onChange={(event) => {
                setTyped(event.target.value);
              }}
            />
            {name && (
              <CloseButton
                label="Clear name"
                onClick={() => {
                  setTyped("");
                  // The button goes with the name.
                  input.current?.focus();
                }}
              />
            )}
          </div>
          {name.trim() && valid === null && (
            <p role="alert" className={styles.error}>
              Enter 1–{MAX_NAME_LENGTH} characters for your display name.
            </p>
          )}
        </div>
        {/* Under the card, so that what is said moves nothing above it. */}
        <Status sending={sending} />
        <Said sending={sending}>{message}</Said>
        <div className={styles.foot}>
          <Button
            type="submit"
            disabled={valid === null || !online}
            unavailable={sending}
          >
            {name.trim() ? "Continue" : "Enter your name to continue"}
          </Button>
        </div>
      </form>
    </Page>
  );
}

function LevelStep({ name }: { name: string }) {
  const navigate = useNavigate();
  const online = useOnline();
  const [picked, setPicked] = useState(1);
  const [sending, setSending] = useState(false);
  const [message, say] = useMessage();
  const heading = useScreenHeading("Your starting level");
  const level = byId(picked);
  const text = LEVEL_TEXT[picked];

  async function start() {
    if (sending) return;
    setSending(true);
    try {
      await completeOnboarding(name, picked);
    } catch {
      say("Your profile was not saved. Try again.");
      setSending(false);
    }
  }

  return (
    <Page swapped>
      <ProgressHeader
        label="STARTING LEVEL"
        count="Step 2 of 2"
        current={2}
        total={2}
        backLabel="Back to your name"
        onBack={() => {
          if (!sending) void navigate("?step=name");
        }}
      />
      <div className={styles.intro}>
        <span className={styles.hello}>
          <span lang="zh-CN">选择级别</span> ·{" "}
          <span lang="zh-Latn">xuǎnzé jíbié</span>
        </span>
        <h1 ref={heading} tabIndex={-1} className={styles.title}>
          Where are you starting?
        </h1>
      </div>
      <fieldset className={styles.tiles}>
        <legend className={styles.unseen}>Your level</legend>
        {LEVELS.map(({ id, label }) => (
          <label key={id} className={styles.tile}>
            <input
              type="radio"
              name="level"
              className={styles.unseen}
              checked={picked === id}
              onChange={() => {
                setPicked(id);
              }}
            />
            {label}
          </label>
        ))}
        <p className={styles.later}>{NEXT_LATER} and above · Coming later</p>
      </fieldset>
      <section className={styles.card} aria-label={level.label}>
        <div>
          <h2 className={styles.levelName}>{level.label}</h2>
          <p className={styles.band}>
            {text?.band} · {count(level.cumulativeWords)} words
          </p>
        </div>
        <p className={styles.lead}>{text?.canDo}</p>
        <ul className={styles.samples} aria-label="Sample words">
          {level.sampleWords.map((sample) => (
            <li key={sample.word}>
              <WordRow {...sample} />
            </li>
          ))}
        </ul>
        <p className={styles.note}>
          You&apos;ll practise {rangeLabel(picked)}. Unlock higher levels later
          by passing a mock exam.
        </p>
      </section>
      <div className={styles.foot}>
        <Button
          disabled={!online}
          unavailable={sending}
          onClick={() => void start()}
        >
          Start learning at {level.label}
        </Button>
        <Status sending={sending} />
        <Said sending={sending}>{message}</Said>
      </div>
    </Page>
  );
}

export function Onboarding() {
  const profile = useProfile();
  const [params] = useSearchParams();
  const step = params.get("step");
  // Known before the stored row has been read back.
  const [given, setGiven] = useState<string>();
  if (profile?.onboarded) return <Navigate to="/" replace />;
  // Not yet read: there may be a name to resume with.
  if (profile === undefined) return <Loading />;
  const saved = given ?? profile?.name ?? "";
  // docs/account.md §8: a learner who stopped half way resumes where they were.
  if (step === null || (step === "level" && !saved))
    return <Navigate to={saved ? "?step=level" : "?step=name"} replace />;
  return step === "level" ? (
    <LevelStep name={saved} />
  ) : (
    <NameStep saved={saved} onSaved={setGiven} />
  );
}
