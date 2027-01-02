// docs/account.md §9, decision 8, and docs/architecture.md, Privacy: what the app
// says it stores. It must stay true of what the app does.

import { signInWays } from "../../data/account";
import { transcriptRetentionDays } from "../../lib/config";
import { Button } from "../../ui/Button";
import { Sheet } from "../../ui/Sheet";
import styles from "./account.module.css";

// What of the account Supabase keeps depends on the ways in that are shown.
function account() {
  const { google, email, password } = signInWays();
  return [
    "Your display name, HSK level and study progress. Our sign-in provider, Supabase, keeps your email address",
    password && " and a scrambled copy of your password",
    google && ` and, if you use Google, the name and picture Google sends`,
    ".",
    google &&
      email &&
      " Google and email links with the same verified email share one account.",
  ]
    .filter(Boolean)
    .join("");
}

// What is said of the AI services, by whose AI marks and answers: Anthropic's,
// or DeepSeek's in a build with VITE_AI_PROVIDER=deepseek, for where Claude may
// not be used. The owner approved the words of the second on 2 Jan 2027 (docs/account.md §9, decision 9).
const deepSeek = () =>
  (import.meta.env.VITE_AI_PROVIDER as string | undefined)
    ?.trim()
    .toLowerCase() === "deepseek";
const AI_SERVICES = {
  anthropic: {
    processing:
      "When you use Talk To Me, HSK Speaking or AI feedback, what you say or write is processed by AI services. Anthropic keeps requests to its AI model for 30 days, or up to 2 years if its safety checks flag them. ElevenLabs, which provides the voice, also keeps a copy for a while.",
    deletion: "AI services delete their copies on their own schedule.",
  },
  deepseek: {
    processing:
      "When you use Talk To Me, HSK Speaking or AI feedback, what you say or write is processed by AI services. Our AI feedback is written by DeepSeek's AI and can be wrong. What it receives goes to China. DeepSeek may keep it, with no fixed time for deleting it, and may use it to train its models. ElevenLabs, which provides the voice and the conversation in Talk To Me, also keeps a copy for a while.",
    deletion: "AI services keep their copies under their own rules.",
  },
};

// The published build, for invited people, is the one with DeepSeek: only it
// says who carries the data, and says that under its AI services.
function whatWeStore() {
  const published = deepSeek();
  const ai = AI_SERVICES[published ? "deepseek" : "anthropic"];
  const facts = [
    ["Account", account()],
    [
      "Voice",
      `The app never stores microphone audio. Talk To Me transcripts and their feedback are deleted after ${String(transcriptRetentionDays)} days.`,
    ],
    ["AI services", ai.processing],
    [
      "This device",
      "A copy of your progress is kept on this device and removed when you sign out.",
    ],
    [
      "Delete",
      `Delete account in your profile permanently removes your account and learning data from our database. ${ai.deletion}`,
    ],
  ];
  if (published)
    facts.push([
      "Hosting",
      "Cloudflare serves the app and Render runs its server, so what you send to that server passes through them.",
    ]);
  return facts;
}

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
        {whatWeStore().map(([name, text]) => (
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

// Agreed to by signing in, so it stands by the button that does it, and is read
// before (docs/account.md §9, decision 8).
export function Consent() {
  return (
    deepSeek() && (
      <p className={styles.consent}>
        By signing in you agree that what you say or write in the AI features is
        sent to DeepSeek in China, which may keep it.
      </p>
    )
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
