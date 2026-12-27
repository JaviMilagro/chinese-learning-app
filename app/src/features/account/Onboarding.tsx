// docs/account.md §3.2–3.3 and §8; design/Onboarding and OnboardingLevel. The
// step is in the address, so Back leads from the level to the name.

import {
  useId,
  useRef,
  useState,
  type ReactNode,
  type SubmitEvent,
} from "react";
import {
  Navigate,
  useLocation,
  useNavigate,
  useSearchParams,
} from "react-router";
import {
  completeOnboarding,
  saveName,
  signOut,
  useAuthUser,
} from "../../data/account";
import { useProfile } from "../../data/functions";
import { count, laterFrom } from "../../lib/format";
import { byId, rangeLabel, selectable } from "../../lib/levels";
import { CONTENT_MAX_LEVEL } from "../../lib/config";
import { validateDisplayName } from "../../lib/profile";
import { Button } from "../../ui/Button";
import { CloseButton } from "../../ui/CloseButton";
import { useMessage, useScreenHeading } from "../../ui/focus";
import { Loading } from "../../ui/Loading";
import { ProgressHeader } from "../../ui/ProgressHeader";
import { SectionBackground } from "../../ui/SectionBackground";
import { useLeave } from "../../ui/useLeave";
import { WordRow } from "../../ui/WordRow";
import styles from "./account.module.css";
import { levelText } from "./levelText";
import { NameError } from "./NameError";
import { Settled } from "./Settled";
import { useOnline } from "../../ui/useOnline";

const LEVELS = selectable({ highestUnlockedLevel: CONTENT_MAX_LEVEL });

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

// The level picked on the second step travels with its history entry, so that it
// is still picked after a step back, or a reload.
const pickedIn = (state: unknown) => {
  const { level } = (state ?? {}) as { level?: unknown };
  return LEVELS.find(({ id }) => id === level)?.id ?? 1;
};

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

function NameStep({ saved, level }: { saved: string; level: number }) {
  const { givenName } = useAuthUser();
  const navigate = useNavigate();
  const online = useOnline();
  const [typed, setTyped] = useState<string>();
  const [sending, setSending] = useState(false);
  const [message, say] = useMessage();
  const heading = useScreenHeading("Your name");
  const input = useRef<HTMLInputElement>(null);
  const wrong = useId();
  // A learner who stopped half way sees the name they gave.
  const name = typed ?? (saved || givenName);
  // Where the name in the box came from.
  const fromGoogle = !saved && givenName !== "";
  const source =
    typed !== undefined ? "Edited" : fromGoogle ? "From Google" : "Required";
  const valid = validateDisplayName(name);
  const refused = name.trim() !== "" && valid === null;

  async function save(event: SubmitEvent) {
    event.preventDefault();
    if (valid === null || sending || !online) return;
    setSending(true);
    try {
      // The new name is shown before this resolves.
      await saveName(valid);
      // Only from here: whoever has moved on is not fetched back.
      if (location.pathname === "/onboarding")
        await navigate("?step=level", { state: { level } });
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
        {fromGoogle && (
          <p className={styles.lead}>
            We pre-filled this from your Google account. Edit it if you prefer a
            nickname.
          </p>
        )}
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
              aria-invalid={refused || undefined}
              aria-describedby={refused ? wrong : undefined}
              onChange={(event) => {
                setTyped(event.target.value);
              }}
            />
            {name && (
              <CloseButton
                label="Clear name"
                className={styles.clear}
                onClick={() => {
                  setTyped("");
                  // The button goes with the name.
                  input.current?.focus();
                }}
              />
            )}
          </div>
          {refused && <NameError id={wrong} className={styles.error} />}
          {/* docs/account.md §9, decision 8: the approved words. */}
          <p className={styles.lead}>
            We use this to greet you. In Talk To Me, your tutor uses it too, so
            it goes to our voice service.
          </p>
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

function LevelStep({
  name,
  picked,
  onPick,
}: {
  name: string;
  picked: number;
  onPick: (level: number) => void;
}) {
  const back = useLeave("?step=name");
  const online = useOnline();
  const [sending, setSending] = useState(false);
  const [message, say] = useMessage();
  const heading = useScreenHeading("Your starting level");
  const level = byId(picked);
  const text = levelText(picked);
  const samples = useId();

  async function start() {
    if (sending) return;
    setSending(true);
    try {
      const kept = await completeOnboarding(name, picked);
      if (kept === null) return;
      // Started before with another level, and this one is not unlocked.
      onPick(kept);
      say(
        `Your profile already starts at ${byId(kept).label}, so that level is kept.`,
      );
      setSending(false);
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
          if (!sending) back();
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
                onPick(id);
              }}
            />
            {label}
          </label>
        ))}
        <p className={styles.later}>{laterFrom(CONTENT_MAX_LEVEL + 1)}</p>
      </fieldset>
      <section className={styles.card} aria-label={level.label}>
        <div>
          <h2 className={styles.levelName}>{level.label}</h2>
          <p className={styles.band}>
            {text.band} · {count(level.cumulativeWords)} words
          </p>
        </div>
        <p className={styles.lead}>{text.canDo}</p>
        <p id={samples} className={styles.caption}>
          Sample words at {level.label}
        </p>
        <ul className={styles.samples} aria-labelledby={samples}>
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
  const navigate = useNavigate();
  const { state } = useLocation() as { state: unknown };
  const [picked, setPicked] = useState(() => pickedIn(state));
  const pick = (level: number) => {
    setPicked(level);
    void navigate("?step=level", { replace: true, state: { level } });
  };
  if (profile?.onboarded) return <Navigate to="/" replace />;
  // Not yet read: there may be a name to resume with.
  if (profile === undefined) return <Loading />;
  const saved = profile?.name ?? "";
  // docs/account.md §8: a learner who stopped half way resumes where they were.
  if (step === null || (step === "level" && !saved))
    return <Navigate to={saved ? "?step=level" : "?step=name"} replace />;
  return step === "level" ? (
    <LevelStep name={saved} picked={picked} onPick={pick} />
  ) : (
    <NameStep saved={saved} level={picked} />
  );
}
