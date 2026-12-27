// The words of the next level the learner cannot study yet, to read only
// (docs/account.md §3.6 and §4; design/ProfilePreview).

import { memo, useCallback, useDeferredValue, useMemo, useState } from "react";
import { Link } from "react-router";
import { useProfile, useReviewItems } from "../../data/functions";
import { CONTENT_MAX_LEVEL } from "../../lib/config";
import { count, lockHint } from "../../lib/format";
import { find, type HskLevel } from "../../lib/levels";
import { search } from "../../lib/pinyin";
import { aboveLevelTone, toneVariables } from "../../lib/theme";
import { previewWords, type PreviewWord } from "../../lib/words";
import { Button } from "../../ui/Button";
import { EmptyState } from "../../ui/EmptyState";
import { Loading } from "../../ui/Loading";
import { ScreenHeader } from "../../ui/ScreenHeader";
import { SearchField } from "../../ui/SearchField";
import { SectionBackground } from "../../ui/SectionBackground";
import { useInSteps } from "../../ui/useInSteps";
import { useLeave } from "../../ui/useLeave";
import { useLoaded, WhenRead } from "../../ui/WhenRead";
import { WordRow } from "../../ui/WordRow";
import styles from "./levels.module.css";
import { shownMeanings } from "./meanings";
import { nextToStudy } from "./nextLevel";
import { useOnline } from "../../ui/useOnline";

// A word with its meanings as they are shown. The search reads those and the
// dictionary's own.
type Listed = PreviewWord & { shown: readonly string[] };
const listed = (word: PreviewWord): Listed => {
  const shown = shownMeanings(word.meanings);
  return { ...word, shown, meanings: [...shown, ...word.meanings] };
};

const keyOf = (word: PreviewWord) => word.id ?? `${word.word}|${word.pinyin}`;

// The words of this level saved from Talk To Me or Test Me, by their key, with
// the level each was saved at.
function useSaved(level: number) {
  const items = useReviewItems("word");
  return useMemo(
    () =>
      new Map(
        (items ?? []).flatMap((item) =>
          item.level === level && item.savedAtLevel !== null
            ? [[item.itemKey, item.savedAtLevel] as const]
            : [],
        ),
      ),
    [items, level],
  );
}

// Vocabulary lists what was saved at the learner's level or below: only those
// lead there.
function SavedMark({
  word,
  at,
  level,
}: {
  word: string;
  at: number;
  level: number;
}) {
  const tone = toneVariables(aboveLevelTone);
  return at <= level ? (
    <Link
      to="/vocabulary?tab=saved"
      className={styles.saved}
      style={tone}
      aria-label={`Saved · open ${word}`}
    >
      Saved · open
    </Link>
  ) : (
    <span className={styles.saved} style={tone}>
      Saved at {find(at)?.label}
    </span>
  );
}

// Drawn again only when what it shows changes: a key press leaves a thousand
// rows alone until the search has caught up.
const Rows = memo(function Rows({
  label,
  words,
  saved,
  level,
}: {
  label: string;
  words: readonly Listed[];
  saved: ReadonlyMap<string, number>;
  // The learner's own.
  level: number;
}) {
  return (
    <ul className={styles.preview} aria-label={label}>
      {words.map((word) => {
        const at = saved.get(keyOf(word));
        return (
          <li key={keyOf(word)}>
            <WordRow
              word={word.word}
              pinyin={word.pinyin}
              meanings={word.shown}
              trailing={
                at !== undefined && (
                  <SavedMark word={word.word} at={at} level={level} />
                )
              }
            />
          </li>
        );
      })}
    </ul>
  );
});

function Words({
  level,
  current,
  words,
}: {
  level: HskLevel;
  current: number;
  words: readonly Listed[];
}) {
  const [query, setQuery] = useState("");
  const saved = useSaved(level.id);
  // Typing stays quick while a long list catches up.
  const deferred = useDeferredValue(query);
  const found = useMemo(() => search(words, deferred), [words, deferred]);
  const rows = useInSteps(found);
  const example = level.sampleWords[0];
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
        {/* Only while something is searched for: the line above has the total. */}
        {query.trim() !== "" &&
          `${count(found.length)} of ${count(words.length)} shown`}
      </p>
      {found.length === 0 ? (
        <EmptyState
          title={`No matching ${level.label} words`}
          action={
            <Button
              variant="tinted"
              onClick={() => {
                // This button goes: the focus moves to the box it cleared.
                document
                  .querySelector<HTMLInputElement>('input[type="search"]')
                  ?.focus();
                setQuery("");
              }}
            >
              Clear filter
            </Button>
          }
        >
          Try hanzi (<span lang="zh-CN">{example?.word}</span>), pinyin (
          {example?.pinyin}) or an English meaning.
        </EmptyState>
      ) : (
        <Rows
          label={`${level.label} words`}
          words={rows}
          saved={saved}
          level={current}
        />
      )}
    </>
  );
}

function List({ level, current }: { level: HskLevel; current: number }) {
  const words = useLoaded(
    useCallback(
      async () => (await previewWords(level.id)).map(listed),
      [level.id],
    ),
  );
  return (
    <WhenRead value={words} failure="The words could not be loaded.">
      {(read) => <Words level={level} current={current} words={read} />}
    </WhenRead>
  );
}

// The lists of the levels without content are not kept on the device, and one
// asked for with no connection would call the whole app out of date: it waits
// for the connection. Once asked for, it stays.
function Level({ level, current }: { level: HskLevel; current: number }) {
  const online = useOnline();
  const kept = level.id <= CONTENT_MAX_LEVEL;
  const [asked, setAsked] = useState(kept || online);
  if (!asked && online) setAsked(true);
  return asked ? (
    <List level={level} current={current} />
  ) : (
    <p role="alert" className={styles.said}>
      This list needs a connection.
    </p>
  );
}

export function Preview() {
  const profile = useProfile();
  const back = useLeave("/profile");
  // Set since onboarding, which the guard asks for.
  const highest = profile?.highestUnlockedLevel ?? 1;
  const level = profile ? nextToStudy(highest) : null;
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
          <>
            <Level
              key={level.id}
              level={level}
              current={profile.hskLevel ?? 1}
            />
            <p className={styles.rule}>{lockHint(level.id, highest)}</p>
          </>
        ) : (
          <p className={styles.said}>
            Every level is unlocked. There is nothing above to preview.
          </p>
        )}
      </div>
    </SectionBackground>
  );
}
