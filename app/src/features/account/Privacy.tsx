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
    "When you use Talk To Me or AI feedback, what you say or write is processed by AI services. Anthropic keeps requests to its AI model for 30 days. ElevenLabs, which provides the voice, also keeps a copy for a while.",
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
      <Button onClick={onClose}>{done}</Button>
    </Sheet>
  );
}
