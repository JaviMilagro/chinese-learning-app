// docs/account.md §3.1 and §8; design/SignIn.

import {
  useEffect,
  useState,
  type ReactNode,
  type Ref,
  type SubmitEvent,
  useSyncExternalStore,
} from "react";
import { Link, Navigate, useNavigate } from "react-router";
import {
  codeFailed,
  sendSignInLink,
  signInProblem,
  signInWithGoogle,
} from "../../data/account";
import { useUserId } from "../../data/functions";
import {
  currentFarewell,
  sayFarewell,
  subscribeFarewell,
  type Farewell,
} from "../../data/learner";
import { useCountdown } from "../../lib/countdown";
import { statusTone, toneVariables } from "../../lib/theme";
import { Button } from "../../ui/Button";
import { useMessage, useScreenHeading } from "../../ui/focus";
import { SectionBackground } from "../../ui/SectionBackground";
import styles from "./account.module.css";
import { Privacy } from "./Privacy";
import { Settled } from "./Settled";
import { useOnline } from "../../ui/useOnline";

// docs/account.md, edge cases.
const PROBLEMS = {
  expired: "That sign-in link has expired — enter your email for a fresh one.",
  cancelled:
    "Google sign-in was cancelled. Try again or use an email sign-in link.",
  failed: "Sign-in did not work. Try again.",
};
// The same, for a learner who is signed in already: there is nothing to retry.
const SIGNED_IN_PROBLEMS: typeof PROBLEMS = {
  expired: "That sign-in link has expired. You are already signed in.",
  cancelled: "Google sign-in was cancelled. You are already signed in.",
  failed: "That sign-in did not work. You are already signed in.",
};
const CODE_FAILED =
  "That link did not work here. Open it in the browser you asked from, or enter your email for a fresh one.";
const NOT_SENT = {
  "too-many": "Too many links have been asked for. Wait a while and try again.",
  "bad-address": "That email address was not accepted. Check it and try again.",
  failed:
    "The link could not be sent. Check your connection and try again in a minute.",
};

// How soon another link may be asked for.
const RESEND_AFTER_MS = 60_000;

// What is said here of an account that was asked to be deleted.
const FAREWELLS: Record<Farewell, string> = {
  deleted: "Your account and learning data have been deleted.",
  unconfirmed:
    "We could not confirm that your account was deleted. Sign in again to check.",
};

// Also what turns up while the screen is open. Said once: the next visit does
// not say it again.
function useFarewell() {
  const stored = useSyncExternalStore(subscribeFarewell, currentFarewell);
  const [shown, setShown] = useState(stored);
  if (stored !== null && stored !== shown) setShown(stored);
  useEffect(() => {
    if (stored !== null) sayFarewell(null);
  }, [stored]);
  return shown;
}

// The page of the sign-in screens, with what is drawn behind it.
function Page({ children }: { children: ReactNode }) {
  return (
    <SectionBackground section="account" art="sign-in">
      <div className={styles.content}>{children}</div>
    </SectionBackground>
  );
}

// docs/account.md §8, Offline: both ways in are off, and it says why.
const Offline = () => (
  <p role="status">You&apos;re offline — connect to the internet to sign in.</p>
);

// The privacy sheet under either card.
type Sheet = Parameters<typeof Privacy>[0];

// The name of the app over one card, and what is stored under it.
function Entry({
  titleRef,
  swapped,
  sheet,
  children,
}: {
  titleRef?: Ref<HTMLHeadingElement>;
  // The card has taken the place of another.
  swapped: boolean;
  sheet: Sheet;
  children: ReactNode;
}) {
  return (
    <Page>
      <header className={styles.hero}>
        <span aria-hidden="true" lang="zh-CN" className={styles.badge}>
          学
          <svg viewBox="0 0 24 24">
            <path d="M5 12.5l4.5 4.5L19 7.5" />
          </svg>
        </span>
        <span className={styles.hello}>
          <span lang="zh-CN">你好</span> · <span lang="zh-Latn">nǐ hǎo</span>
        </span>
        <h1 ref={titleRef} tabIndex={-1} className={styles.title}>
          Learn Chinese
        </h1>
        <p className={styles.subtitle}>
          Writing, vocabulary, listening and speaking — built around your HSK
          level.
        </p>
      </header>
      <Settled swapped={swapped} className={styles.card}>
        {children}
      </Settled>
      <Privacy {...sheet} />
    </Page>
  );
}

// The last link that was asked for.
interface Asked {
  to: string;
  at: number;
}

type Outcome = Awaited<ReturnType<typeof sendSignInLink>>;

// Whether another may not yet be asked for the same address.
const tooSoon = (asked: Asked | null, email: string) =>
  asked !== null &&
  asked.to.trim().toLowerCase() === email.trim().toLowerCase() &&
  Date.now() - asked.at < RESEND_AFTER_MS;

function Sent({
  asked,
  sending,
  ask,
  sheet,
  onBack,
}: {
  asked: Asked;
  // A link is on its way, asked for here or before this card was left.
  sending: boolean;
  ask: (to: string) => Promise<Outcome>;
  sheet: Sheet;
  onBack: () => void;
}) {
  const wait = useCountdown(asked.at + RESEND_AFTER_MS);
  // What the last asking came to. It takes the focus, so that it is read.
  const [message, say] = useMessage();
  const online = useOnline();
  const heading = useScreenHeading("Check your inbox");
  const held = wait > 0 || sending || !online;

  async function resend() {
    if (held) return;
    const outcome = await ask(asked.to);
    say(outcome === "sent" ? "Link sent again." : NOT_SENT[outcome]);
  }

  return (
    <Entry swapped sheet={sheet}>
      <div className={styles.inbox}>
        <span
          aria-hidden="true"
          className={styles.mail}
          style={toneVariables(statusTone.mastered)}
        >
          <svg viewBox="0 0 24 24">
            <rect x="3" y="5" width="18" height="14" rx="2.5" />
            <path d="M4 7l8 6 8-6" />
          </svg>
        </span>
        <h2 ref={heading} tabIndex={-1} className={styles.heading}>
          Check your inbox
        </h2>
        <p className={styles.subtitle}>
          We sent a sign-in link to <strong>{asked.to}</strong>. Open it on this
          device, in this browser.
        </p>
        <div className={styles.actions}>
          <button
            type="button"
            className={styles.link}
            aria-disabled={held || undefined}
            onClick={() => void resend()}
          >
            {wait > 0 ? `Resend in ${String(wait)} s` : "Resend link"}
          </button>
          <button type="button" className={styles.quiet} onClick={onBack}>
            Use another method
          </button>
        </div>
        {/* Under the links, so that nothing said here moves them. */}
        <div className={styles.said}>
          {!online && <Offline />}
          {/* Not the last outcome while another is on its way. */}
          {!sending && message}
        </div>
      </div>
    </Entry>
  );
}

// Google's mark, in its own colours.
function GoogleMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className={styles.google}>
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

function Form({
  problem,
  farewell,
  email,
  setEmail,
  asked,
  sending,
  ask,
  sheet,
  onSent,
}: {
  problem: string | null;
  farewell: Farewell | null;
  email: string;
  setEmail: (email: string) => void;
  asked: Asked | null;
  sending: boolean;
  ask: (to: string) => Promise<Outcome>;
  sheet: Sheet;
  // To the inbox, for what has been sent.
  onSent: () => void;
}) {
  const online = useOnline();
  const [leaving, setLeaving] = useState(false);
  const busy = leaving || sending;
  // A link asked for before this form came up, and still on its way.
  const [earlier, setEarlier] = useState(sending);
  const [message, say] = useMessage(problem);
  const heading = useScreenHeading("Sign in");

  useEffect(() => {
    void codeFailed(location.href).then((failed) => {
      if (failed) say(CODE_FAILED);
    });
  }, [say]);

  async function google() {
    say(null);
    setLeaving(true);
    try {
      await signInWithGoogle();
    } catch {
      say("Google sign-in did not start. Try again.");
    }
    setLeaving(false);
  }

  async function send(event: SubmitEvent) {
    event.preventDefault();
    // The link for this address is still on its way.
    if (tooSoon(asked, email)) {
      onSent();
      return;
    }
    say(null);
    setEarlier(false);
    const outcome = await ask(email);
    if (outcome === "sent") onSent();
    else say(NOT_SENT[outcome]);
  }

  return (
    <Entry titleRef={heading} swapped={asked !== null} sheet={sheet}>
      {farewell && <p role="status">{FAREWELLS[farewell]}</p>}
      {!online && <Offline />}
      {message}
      {earlier && sending && <p role="status">Still sending the last link…</p>}
      <Button disabled={busy || !online} onClick={() => void google()}>
        <span className={styles.withIcon}>
          <GoogleMark />
          Continue with Google
        </span>
      </Button>
      <p className={styles.or}>or sign in with email</p>
      <form className={styles.stack} onSubmit={(event) => void send(event)}>
        <label className={styles.field}>
          Email address
          <input
            type="email"
            required
            autoComplete="email"
            placeholder="you@example.com"
            className={styles.input}
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
            }}
          />
        </label>
        <Button type="submit" variant="tinted" disabled={busy || !online}>
          Email me a sign-in link
        </Button>
        <p className={styles.note}>
          No password needed — Google and email sign-in with the same verified
          email share one account.
        </p>
      </form>
    </Entry>
  );
}

// A bad link opened while signed in is still explained.
function BadLink({ problem }: { problem: string }) {
  const [message] = useMessage(problem);
  const heading = useScreenHeading("Sign-in link");
  return (
    <Page>
      <div className={styles.sent}>
        <h1 ref={heading} tabIndex={-1} className={styles.title}>
          Sign-in link
        </h1>
        {message}
        <Link to="/">Continue to the app</Link>
      </div>
    </Page>
  );
}

export function SignIn() {
  const userId = useUserId();
  const navigate = useNavigate();
  const [found, setFound] = useState(() => signInProblem(location.href));
  const [email, setEmail] = useState("");
  const [asked, setAsked] = useState<Asked | null>(null);
  const [inbox, setInbox] = useState(false);
  // Kept here: a link may still be on its way once its card has been left.
  const [sending, setSending] = useState(false);
  const [reading, setReading] = useState(false);
  const farewell = useFarewell();
  const sheet = {
    open: reading,
    onOpen: () => {
      setReading(true);
    },
    onClose: () => {
      setReading(false);
    },
  };

  // Records what was sent, and leaves the learner where they are.
  async function ask(to: string) {
    setSending(true);
    const outcome = await sendSignInLink(to);
    setSending(false);
    if (outcome === "sent") {
      setAsked({ to, at: Date.now() });
      // A new link answers what was wrong with an old one.
      setFound(null);
      // Only here: whoever has moved on is not fetched back.
      if (location.pathname === "/sign-in")
        void navigate("/sign-in", { replace: true });
    }
    return outcome;
  }

  if (userId !== null)
    return found ? (
      <BadLink problem={SIGNED_IN_PROBLEMS[found]} />
    ) : (
      <Navigate to="/" replace />
    );
  if (inbox && asked !== null)
    return (
      <Sent
        asked={asked}
        sending={sending}
        ask={ask}
        sheet={sheet}
        onBack={() => {
          setInbox(false);
        }}
      />
    );
  return (
    <Form
      problem={found && PROBLEMS[found]}
      farewell={farewell}
      email={email}
      setEmail={setEmail}
      asked={asked}
      sending={sending}
      ask={ask}
      sheet={sheet}
      onSent={() => {
        setInbox(true);
      }}
    />
  );
}
