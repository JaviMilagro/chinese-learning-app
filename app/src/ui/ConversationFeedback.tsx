// The feedback after a conversation (Talk To Me) or a spoken practice (HSK
// Speaking), one shape for both (docs/talk-to-me.md §4.3,
// docs/test-me-speaking.md §2): what went well, fixes, words to save, phrases to
// say again and grammar used. It shows what it is given: the screen asks for the
// feedback and saves the words.

import { useState, type ReactNode } from "react";
import { plural } from "../lib/format";
import { answerTone, toneVariables } from "../lib/theme";
import { Unsaved } from "../lib/unsaved";
import { Button } from "./Button";
import styles from "./ConversationFeedback.module.css";
import { Disclosure } from "./Disclosure";
import { Notice } from "./focus";
import { LevelBadge } from "./LevelBadge";
import { Pattern } from "./Pattern";
import { WordRow } from "./WordRow";

export interface SuggestedWord {
  word: string;
  pinyin: string;
  level: number;
  meanings: string[];
}

export interface Feedback {
  takeaway: string;
  grammarUsed: { grammarId: string; pattern: string; note: string }[];
  fixes: {
    id: string;
    wrongZh: string;
    wrongPy: string;
    rightZh: string;
    rightPy: string;
    note: string;
  }[];
  practicePhrases: {
    id: string;
    word: string;
    pinyin: string;
    reasonTag: keyof typeof REASONS;
    note: string;
  }[];
  words: SuggestedWord[];
}

const REASONS = {
  asr_uncertain: "Speech recognition unsure",
  used_help: "Used English help",
  hesitated: "Paused mid-sentence",
};

// How many words are picked before the learner says otherwise.
const PICKED = 3;

function Words({
  words,
  onSave,
}: {
  words: SuggestedWord[];
  onSave: (words: SuggestedWord[]) => Promise<void>;
}) {
  const [picked, setPicked] = useState(
    () => new Set(words.slice(0, PICKED).map((one) => one.word)),
  );
  const [saving, setSaving] = useState<"no" | "busy" | "done" | "failed">("no");
  const chosen = words.filter((one) => picked.has(one.word));
  const ready = chosen.length > 0 && (saving === "no" || saving === "failed");
  const busy = saving === "busy";
  const save = () => {
    setSaving("busy");
    onSave(chosen).then(
      () => {
        setSaving("done");
      },
      (error: unknown) => {
        // The app has said a change that could not be saved: no second message.
        setSaving(error instanceof Unsaved ? "no" : "failed");
      },
    );
  };
  return (
    <section className={styles.card}>
      <div className={styles.head}>
        <h2>Save new words</h2>
        <span>{chosen.length} selected</span>
      </div>
      <ul className={styles.list}>
        {words.map((one) => (
          <li key={one.word}>
            <WordRow
              word={one.word}
              pinyin={one.pinyin}
              meanings={one.meanings}
              badge={<LevelBadge level={one.level} />}
              tinted
              trailing={
                // As wide as a finger, around a box of the usual size.
                <label className={styles.pick}>
                  <input
                    type="checkbox"
                    aria-label={`Save ${one.word}`}
                    checked={picked.has(one.word)}
                    // What is being saved stays what is said to be saved.
                    disabled={busy}
                    onChange={() => {
                      const next = new Set(picked);
                      if (!next.delete(one.word)) next.add(one.word);
                      setPicked(next);
                      setSaving("no");
                    }}
                  />
                </label>
              }
            />
          </li>
        ))}
      </ul>
      {saving === "failed" && <Notice>The words could not be saved.</Notice>}
      <Button
        variant="secondary"
        // Not `disabled`, which would drop the focus.
        unavailable={!ready}
        onClick={() => {
          if (ready) save();
        }}
      >
        {saving === "done"
          ? "Saved to Vocabulary"
          : chosen.length
            ? `Save ${plural(chosen.length, "word")} to Vocabulary`
            : "Choose words to save"}
      </Button>
    </section>
  );
}

export function ConversationFeedback({
  feedback,
  badge,
  summary,
  children,
  noFixes,
  onSave,
}: {
  feedback: Feedback;
  // Such as "Practice feedback", over the takeaway, with `summary` beside it.
  badge?: string;
  summary?: string;
  // What one section adds to the first card, under the takeaway.
  children?: ReactNode;
  // Said where there are no fixes; without it nothing is.
  noFixes?: string;
  onSave: (words: SuggestedWord[]) => Promise<void>;
}) {
  const { takeaway, fixes, words, practicePhrases, grammarUsed } = feedback;
  const headed = badge !== undefined || summary !== undefined;
  return (
    <div className={styles.body}>
      {(headed || takeaway !== "" || children !== undefined) && (
        <section className={styles.card}>
          {headed && (
            <div className={styles.head}>
              <span className={styles.badge}>{badge}</span>
              <span>{summary}</span>
            </div>
          )}
          {takeaway && (
            <p className={styles.takeaway}>
              <Pattern text={takeaway} prose />
            </p>
          )}
          {children}
        </section>
      )}
      {fixes.length === 0 && noFixes !== undefined && (
        <section className={styles.card}>
          <p>{noFixes}</p>
        </section>
      )}
      {fixes.length > 0 && (
        <section className={styles.card}>
          <div className={styles.head}>
            <h2>Fixes to try · {fixes.length}</h2>
          </div>
          <ul className={styles.list}>
            {fixes.map((fix) => (
              <li key={fix.id} className={styles.item}>
                <span
                  className={styles.wrong}
                  style={toneVariables(answerTone.wrong)}
                >
                  You said <span lang="zh-CN">{fix.wrongZh}</span> (
                  <span lang="zh-Latn">{fix.wrongPy}</span>)
                </span>
                <span
                  lang="zh-CN"
                  className={styles.right}
                  style={toneVariables(answerTone.correct)}
                >
                  {fix.rightZh}
                </span>
                <span lang="zh-Latn" className={styles.small}>
                  {fix.rightPy}
                </span>
                {fix.note && (
                  <span>
                    <Pattern text={fix.note} prose />
                  </span>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
      {words.length > 0 && <Words words={words} onSave={onSave} />}
      {practicePhrases.length > 0 && (
        <Disclosure
          label="Practise saying these"
          note="Speech recognition doesn't grade tones."
          count={practicePhrases.length}
        >
          <ul className={styles.list}>
            {practicePhrases.map((one) => (
              <li key={one.id} className={styles.item}>
                <span>
                  <span lang="zh-CN" className={styles.right}>
                    {one.word}
                  </span>{" "}
                  <span lang="zh-Latn">{one.pinyin}</span>
                </span>
                <span className={styles.small}>{REASONS[one.reasonTag]}</span>
                {one.note && (
                  <span>
                    <Pattern text={one.note} prose />
                  </span>
                )}
              </li>
            ))}
          </ul>
        </Disclosure>
      )}
      {grammarUsed.length > 0 && (
        <Disclosure label="Grammar used" count={grammarUsed.length}>
          <ul className={styles.list}>
            {grammarUsed.map((use) => (
              <li key={use.grammarId + use.pattern} className={styles.item}>
                <span>
                  <Pattern text={use.pattern} />
                </span>
                <span className={styles.small}>
                  <Pattern text={use.note} prose />
                </span>
              </li>
            ))}
          </ul>
        </Disclosure>
      )}
    </div>
  );
}
