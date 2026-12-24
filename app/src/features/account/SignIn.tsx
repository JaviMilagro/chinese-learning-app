// A bare sign-in screen. Account replaces it.

import { useEffect, useState, type SubmitEvent } from "react";
import { Link, Navigate } from "react-router";
import {
  codeProblem,
  sendSignInLink,
  signInProblem,
  signInWithGoogle,
} from "../../data/account";
import { useUserId } from "../../data/functions";
import { useMessage, useScreenHeading } from "../../ui/focus";
import styles from "../../ui/screen.module.css";
import { useOnline } from "./useOnline";

// docs/account.md, edge cases.
const PROBLEMS = {
  expired: "That sign-in link has expired — enter your email for a fresh one.",
  cancelled:
    "Google sign-in was cancelled. Try again or use an email sign-in link.",
  failed: "Sign-in did not work. Try again.",
};
const CODE_PROBLEMS = {
  elsewhere:
    "Open the link in the same browser you asked from, or enter your email for a fresh one.",
  unavailable:
    "Sign-in could not be completed. Check your connection and enter your email for a fresh link.",
};
const NOT_SENT = {
  "too-many": "Too many links have been asked for. Wait a while and try again.",
  "bad-address": "That email address was not accepted. Check it and try again.",
  failed:
    "The link could not be sent. Check your connection and try again in a minute.",
};

function Sent({ to, onBack }: { to: string; onBack: () => void }) {
  const heading = useScreenHeading("Check your inbox");
  return (
    <div className={styles.screen}>
      <h1 ref={heading} tabIndex={-1}>
        Check your inbox
      </h1>
      <p>
        We sent a sign-in link to {to}. Open it on this device, in this browser.
      </p>
      <button type="button" onClick={onBack}>
        Use another email
      </button>
    </div>
  );
}

function Form({
  problem,
  onSent,
}: {
  problem: string | null;
  onSent: (email: string) => void;
}) {
  const online = useOnline();
  const [email, setEmail] = useState("");
  const [sending, setSending] = useState(false);
  const [message, say] = useMessage(problem);
  const heading = useScreenHeading("Sign in");

  useEffect(() => {
    void codeProblem(location.href).then((found) => {
      if (found) say(CODE_PROBLEMS[found]);
    });
  }, [say]);

  async function google() {
    say(null);
    setSending(true);
    try {
      await signInWithGoogle();
    } catch {
      say("Google sign-in did not start. Try again.");
    }
    setSending(false);
  }

  async function send(event: SubmitEvent) {
    event.preventDefault();
    say(null);
    setSending(true);
    const outcome = await sendSignInLink(email);
    setSending(false);
    if (outcome === "sent") onSent(email);
    else say(NOT_SENT[outcome]);
  }

  return (
    <div className={styles.screen}>
      <h1 ref={heading} tabIndex={-1}>
        Learn Chinese
      </h1>
      {!online && (
        <p role="status">
          You&apos;re offline — connect to the internet to sign in.
        </p>
      )}
      {message}
      <button
        type="button"
        disabled={sending || !online}
        onClick={() => void google()}
      >
        Continue with Google
      </button>
      <form onSubmit={(event) => void send(event)}>
        <label>
          Email address
          <input
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
            }}
          />
        </label>
        <button type="submit" disabled={sending || !online}>
          Email me a sign-in link
        </button>
      </form>
    </div>
  );
}

// A bad link opened while signed in is still explained.
function BadLink({ problem }: { problem: string }) {
  const [message] = useMessage(problem);
  const heading = useScreenHeading("Sign-in link");
  return (
    <div className={styles.screen}>
      <h1 ref={heading} tabIndex={-1}>
        Sign-in link
      </h1>
      {message}
      <Link to="/">Continue to the app</Link>
    </div>
  );
}

export function SignIn() {
  const userId = useUserId();
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [problem] = useState(() => {
    const found = signInProblem(location.href);
    return found && PROBLEMS[found];
  });

  if (userId !== null)
    return problem ? (
      <BadLink problem={problem} />
    ) : (
      <Navigate to="/" replace />
    );
  if (sentTo !== null)
    return (
      <Sent
        to={sentTo}
        onBack={() => {
          setSentTo(null);
        }}
      />
    );
  return <Form problem={problem} onSent={setSentTo} />;
}
