// A bare onboarding screen: name and first level. Account replaces it.

import { useState, type SubmitEvent } from "react";
import { Navigate } from "react-router";
import { completeOnboarding } from "../../data/account";
import { useProfile } from "../../data/functions";
import { CONTENT_MAX_LEVEL } from "../../lib/config";
import { selectable } from "../../lib/levels";
import { validateDisplayName } from "../../lib/profile";
import styles from "./SignIn.module.css";
import { useOnline } from "./useOnline";

const LEVELS = selectable({ highestUnlockedLevel: CONTENT_MAX_LEVEL });

export function Onboarding() {
  const profile = useProfile();
  const online = useOnline();
  const [name, setName] = useState("");
  const [level, setLevel] = useState(1);
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  if (profile?.onboarded) return <Navigate to="/" replace />;

  async function save(displayName: string) {
    setMessage(null);
    setSending(true);
    try {
      await completeOnboarding(displayName, level);
    } catch {
      setMessage("Your profile was not saved. Try again.");
    }
    setSending(false);
  }

  function submit(event: SubmitEvent) {
    event.preventDefault();
    const displayName = validateDisplayName(name);
    if (displayName === null) setMessage("Enter a name of 1 to 40 characters.");
    else void save(displayName);
  }

  return (
    <div className={styles.screen}>
      <h1>Welcome</h1>
      {!online && <p role="status">Connect to save your profile and start.</p>}
      {message && <p role="alert">{message}</p>}
      <form onSubmit={submit}>
        <label>
          Your name
          <input
            type="text"
            autoComplete="given-name"
            value={name}
            onChange={(event) => {
              setName(event.target.value);
            }}
          />
        </label>
        <fieldset>
          <legend>Your level</legend>
          {LEVELS.map(({ id, label }) => (
            <label key={id} className={styles.choice}>
              <input
                type="radio"
                name="level"
                checked={level === id}
                onChange={() => {
                  setLevel(id);
                }}
              />
              {label}
            </label>
          ))}
        </fieldset>
        <button type="submit" disabled={sending || !online}>
          Start learning
        </button>
      </form>
    </div>
  );
}
