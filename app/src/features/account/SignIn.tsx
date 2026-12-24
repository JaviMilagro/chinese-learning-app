// A bare sign-in screen. Account replaces it.

import { useState, type SubmitEvent } from "react";
import { Navigate } from "react-router";
import {
  sendSignInLink,
  signInProblem,
  signInWithGoogle,
} from "../../data/account";
import { useUserId } from "../../data/functions";
import styles from "./SignIn.module.css";

// docs/account.md, edge cases.
const PROBLEMS = {
  expired: "That sign-in link has expired — enter your email for a fresh one.",
  cancelled:
    "Google sign-in was cancelled. Try again or use an email sign-in link.",
  failed: "Sign-in did not work. Try again.",
};

export function SignIn() {
  const userId = useUserId();
  const [email, setEmail] = useState("");
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState(() => {
    const problem = signInProblem(location.href);
    return problem && PROBLEMS[problem];
  });
  if (userId !== null) return <Navigate to="/" replace />;

  async function attempt(work: () => Promise<void>, failed: string) {
    setMessage(null);
    setSending(true);
    try {
      await work();
    } catch {
      setMessage(failed);
    }
    setSending(false);
  }

  function send(event: SubmitEvent) {
    event.preventDefault();
    void attempt(async () => {
      await sendSignInLink(email);
      setSentTo(email);
    }, "The link could not be sent. Check your connection and try again in a minute.");
  }

  return (
    <div className={styles.screen}>
      <h1>Learn Chinese</h1>
      {message && <p role="alert">{message}</p>}
      {sentTo === null ? (
        <>
          <button
            type="button"
            disabled={sending}
            onClick={() => {
              void attempt(
                signInWithGoogle,
                "Google sign-in did not start. Try again.",
              );
            }}
          >
            Continue with Google
          </button>
          <form onSubmit={send}>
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
            <button type="submit" disabled={sending}>
              Email me a sign-in link
            </button>
          </form>
        </>
      ) : (
        <>
          <p role="status">
            Check your inbox: we sent a sign-in link to {sentTo}. Open it on
            this device.
          </p>
          <button
            type="button"
            onClick={() => {
              setSentTo(null);
            }}
          >
            Use another email
          </button>
        </>
      )}
    </div>
  );
}
