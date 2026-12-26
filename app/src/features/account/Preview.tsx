// The words of the level above the highest unlocked one, to read only
// (docs/account.md §3.6 and §4; design/ProfilePreview).

import { useCallback, useState } from "react";
import { Link } from "react-router";
import { useProfile, useReviewItems } from "../../data/functions";
import { count, lockHint } from "../../lib/format";
import { next, type HskLevel } from "../../lib/levels";
import { matches } from "../../lib/pinyin";
import { previewWords, type PreviewWord } from "../../lib/words";
import { Loading } from "../../ui/Loading";
import { ScreenHeader } from "../../ui/ScreenHeader";
import { SectionBackground } from "../../ui/SectionBackground";
import { SearchField } from "../../ui/SearchField";
import { useLeave } from "../../ui/useLeave";
import { useLoaded, WhenRead } from "../../ui/WhenRead";
import { WordRow } from "../../ui/WordRow";
import styles from "./levels.module.css";
import { useOnline } from "./useOnline";

// The words of this level saved from Talk To Me or Test Me stay open. A second
// sense of a word has "@level" after its key.
function useSaved(level: number) {
  const items = useReviewItems("word") ?? [];
  return new Set(
    items
      .filter(
        (item) => item.level === level && item.source.startsWith("saved_"),
      )
      .map((item) => item.itemKey.split("@")[0]),
  );
}

function Words({
  level,
  words,
}: {
  level: HskLevel;
  words: readonly PreviewWord[];
}) {
  const [query, setQuery] = useState("");
  const saved = useSaved(level.id);
  const shown = words.filter((word) => matches(query, word));
  return (
    <>
      <p className={styles.said}>
        Read-only · {count(words.length)} new words · saved words stay open
      </p>
      <SearchField
        label={`Filter ${level.label} words`}
        placeholder="Hanzi, pinyin or English"
        value={query}
        onChange={setQuery}
      />
      <p className={styles.count} role="status">
        {count(shown.length)} of {count(words.length)} shown
      </p>
      {shown.length === 0 ? (
        <p className={styles.said}>No matching {level.label} words.</p>
      ) : (
        <ul className={styles.list} aria-label={`${level.label} words`}>
          {shown.map((word) => {
            const key = `${word.word}|${word.pinyin}`;
            return (
              <li key={key}>
                <WordRow
                  word={word.word}
                  pinyin={word.pinyin}
                  meanings={word.meanings}
                  trailing={
                    saved.has(key) && (
                      <Link
                        to="/vocabulary?tab=saved"
                        className={styles.saved}
                        aria-label={`Saved · open ${word.word}`}
                      >
                        Saved · open
                      </Link>
                    )
                  }
                />
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

function Level({ level, highest }: { level: HskLevel; highest: number }) {
  const online = useOnline();
  const words = useLoaded(
    useCallback(() => previewWords(level.id), [level.id]),
  );
  return (
    <>
      <WhenRead
        value={words}
        // The lists of the levels without content are not kept on the device.
        failure={
          online
            ? "The words could not be loaded."
            : "This list needs a connection."
        }
      >
        {(read) => <Words level={level} words={read} />}
      </WhenRead>
      <p className={styles.rule}>{lockHint(level.id, highest)}</p>
    </>
  );
}

export function Preview() {
  const profile = useProfile();
  const back = useLeave("/profile");
  // Set since onboarding, which the guard asks for.
  const highest = profile?.highestUnlockedLevel ?? 1;
  const level = profile ? next(highest) : null;
  const title = level ? `Preview ${level.label}` : "Preview";
  return (
    <SectionBackground section="account">
      <div className={styles.page}>
        <ScreenHeader
          label="预览 · yùlǎn"
          title={title}
          backLabel="Back"
          onBack={back}
        />
        {!profile ? (
          <Loading />
        ) : level ? (
          <Level key={level.id} level={level} highest={highest} />
        ) : (
          <p className={styles.said}>
            Every level is unlocked. There is nothing above to preview.
          </p>
        )}
      </div>
    </SectionBackground>
  );
}
