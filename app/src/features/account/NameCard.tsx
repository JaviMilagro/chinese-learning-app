// The learner's name, and changing it (docs/account.md §3.4 and §8).

import { useEffect, useId, useRef, useState, type SubmitEvent } from "react";
import { saveName, useAuthUser } from "../../data/account";
import { initialOf, validateDisplayName } from "../../lib/profile";
import { Button } from "../../ui/Button";
import { useMessage } from "../../ui/focus";
import { NameError } from "./NameError";
import styles from "./profile.module.css";
import { useOnline } from "../../ui/useOnline";

function Editor({ name, onDone }: { name: string; onDone: () => void }) {
  const online = useOnline();
  const [typed, setTyped] = useState(name);
  const [tried, setTried] = useState(false);
  const [sending, setSending] = useState(false);
  const [message, say] = useMessage();
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    input.current?.focus();
  }, []);
  const valid = validateDisplayName(typed);
  const refused = tried && valid === null;
  const wrong = useId();

  async function save(event: SubmitEvent) {
    event.preventDefault();
    setTried(true);
    if (valid === null || sending || !online) return;
    say(null);
    setSending(true);
    try {
      // The new name is shown before this resolves.
      await saveName(valid);
      onDone();
    } catch {
      say("Your name was not saved. Try again.");
      setSending(false);
    }
  }

  return (
    <form className={styles.editor} onSubmit={(event) => void save(event)}>
      <label className={styles.field}>
        Display name
        <input
          ref={input}
          className={styles.input}
          autoComplete="given-name"
          value={typed}
          aria-invalid={refused || undefined}
          aria-describedby={refused ? wrong : undefined}
          onChange={(event) => {
            setTyped(event.target.value);
            setTried(false);
          }}
        />
      </label>
      {refused && <NameError id={wrong} className={styles.error} />}
      <p role="status" className={styles.status}>
        {sending
          ? "Saving your name…"
          : !online && "Needs internet to update your account."}
      </p>
      {message}
      <div className={styles.pair}>
        {/* What was sent cannot be called back. */}
        <Button variant="neutral" disabled={sending} onClick={onDone}>
          Cancel
        </Button>
        {/* Pressed with a blank name, it says why nothing happened. */}
        <Button
          type="submit"
          unavailable={valid === null || sending || !online}
        >
          {sending ? "Saving…" : "Save name"}
        </Button>
      </div>
    </form>
  );
}

const SIGNED_IN = {
  google: "Signed in with Google",
  email: "Signed in with email link",
  password: "Signed in with password",
};

export function NameCard({ name }: { name: string }) {
  const { method } = useAuthUser();
  const online = useOnline();
  const [editing, setEditing] = useState(false);
  const edit = useRef<HTMLButtonElement>(null);
  const edited = useRef(false);
  // Back to the button the editor was opened with.
  useEffect(() => {
    if (!editing && edited.current) edit.current?.focus();
    edited.current = editing;
  }, [editing]);

  return (
    <section className={styles.card} aria-label="Your name">
      {editing ? (
        <Editor
          name={name}
          onDone={() => {
            setEditing(false);
          }}
        />
      ) : (
        <div className={styles.who}>
          <span aria-hidden="true" className={styles.avatar}>
            {initialOf(name)}
          </span>
          <div className={styles.named}>
            <bdi className={styles.name}>{name}</bdi>
            <span className={styles.muted}>{SIGNED_IN[method]}</span>
          </div>
          <button
            ref={edit}
            type="button"
            className={styles.edit}
            aria-label="Edit name"
            disabled={!online}
            onClick={() => {
              setEditing(true);
            }}
          >
            Edit
          </button>
          {!online && (
            <p className={styles.muted}>
              Needs internet to update your account.
            </p>
          )}
        </div>
      )}
    </section>
  );
}
