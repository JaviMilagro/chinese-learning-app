// A bare onboarding screen: name and first level. Account replaces it.

import { useState, type SubmitEvent } from "react";
import { Navigate } from "react-router";
import { completeOnboarding } from "../../data/account";
import { useProfile } from "../../data/functions";
import { CONTENT_MAX_LEVEL } from "../../lib/config";
import { selectable } from "../../lib/levels";
import { MAX_NAME_LENGTH, validateDisplayName } from "../../lib/profile";
import { useMessage, useScreenHeading } from "../../ui/focus";
import styles from "../../ui/screen.module.css";
import { useOnline } from "./useOnline";

const LEVELS = selectable({ highestUnlockedLevel: CONTENT_MAX_LEVEL });

export function Onboarding() {
  const profile = useProfile();
  const online = useOnline();
  const [typed, setName] = useState<string>();
  const [level, setLevel] = useState(1);
  const [sending, setSending] = useState(false);
  const [message, say] = useMessage();
  const heading = useScreenHeading("Welcome");
  // A learner who stopped half way sees the name they gave.
  const name = typed ?? profile?.name ?? "";
  if (profile?.onboarded) return <Navigate to="/" replace />;

  async function save(displayName: string) {
    say(null);
    setSending(true);
    try {
      await completeOnboarding(displayName, level);
    } catch {
      say("Your profile was not saved. Try again.");
    }
    setSending(false);
  }

  function submit(event: SubmitEvent) {
    event.preventDefault();
    const displayName = validateDisplayName(name);
    if (displayName === null)
      say(`Enter a name of 1 to ${String(MAX_NAME_LENGTH)} characters.`);
    else void save(displayName);
  }

  return (
    <div className={styles.screen}>
      <h1 ref={heading} tabIndex={-1}>
        Welcome
      </h1>
      {!online && <p role="status">Connect to save your profile and start.</p>}
      {message}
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
