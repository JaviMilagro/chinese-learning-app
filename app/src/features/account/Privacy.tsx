// docs/account.md §9, decision 8, and docs/architecture.md, Privacy: what the app
// says it stores. It must stay true of what the app does.

import { transcriptRetentionDays } from "../../lib/config";
import { Button } from "../../ui/Button";
import { Sheet } from "../../ui/Sheet";
import styles from "./account.module.css";

const WHAT_WE_STORE = [
  [
    "Account",
    "Your display name, HSK level and study progress. Our sign-in provider, Supabase, keeps your email address and, if you use Google, the name and picture Google sends. Google and email links with the same verified email share one account.",
  ],
  [
    "Voice",
    `The app never stores microphone audio. Talk To Me transcripts and their feedback are deleted after ${String(transcriptRetentionDays)} days.`,
  ],
  [
    "AI services",
    "When you use Talk To Me, HSK Speaking or AI feedback, what you say or write is processed by AI services. Anthropic keeps requests to its AI model for 30 days, or up to 2 years if its safety checks flag them. ElevenLabs, which provides the voice, also keeps a copy for a while.",
  ],
  [
    "This device",
    "A copy of your progress is kept on this device and removed when you sign out.",
  ],
  [
    "Delete",
    "Delete account in your profile permanently removes your account and learning data from our database. AI services delete their copies on their own schedule.",
  ],
] as const;

// The whole of it, for the sign-in screen and the profile.
export function PrivacySheet({
  title,
  done,
  onClose,
}: {
  title: string;
  // What the button under the text says.
  done: string;
  onClose: () => void;
}) {
  return (
    <Sheet title={title} onClose={onClose}>
      <ul className={styles.facts}>
        {WHAT_WE_STORE.map(([name, text]) => (
          <li key={name}>
            <strong>{name}:</strong> {text}
          </li>
        ))}
      </ul>
      {/* In view under the text, which scrolls behind it. */}
      <div className={styles.done}>
        <Button onClick={onClose}>{done}</Button>
      </div>
    </Sheet>
  );
}

// Whether its sheet is open is kept by the screen: the card over it may be
// replaced while it is being read.
export function Privacy({
  open,
  onOpen,
  onClose,
}: {
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
}) {
  return (
    <>
      {/* The sheet stands beside the small print, not in it. */}
      <div className={styles.privacy}>
        We keep your name, email, HSK level, study progress and answers, and how
        much you use the AI features.{" "}
        <button
          type="button"
          className={styles.link}
          aria-haspopup="dialog"
          onClick={onOpen}
        >
          Privacy details
        </button>
      </div>
      {open && (
        <PrivacySheet title="What we store" done="Got it" onClose={onClose} />
      )}
    </>
  );
}
