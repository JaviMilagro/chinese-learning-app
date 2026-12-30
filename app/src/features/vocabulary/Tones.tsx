// The Tones game (docs/vocabulary.md 5.7): a word sounds and the learner picks
// its tones. Neither its characters nor its pinyin are on the page before the
// answer.

import { useEffect, useRef, useState } from "react";
import type { ReviewItem } from "../../data/functions";
import { audioUrl, prefetchClips } from "../../lib/audio";
import type { ToneWord as Entry } from "../../lib/content-types";
import { toneList } from "../../lib/gameFiles";
import { startedKeys } from "../../lib/games";
import { clipsKept } from "../../lib/media";
import {
  answered,
  clipsOf,
  nextLine,
  NOTES,
  ordinalOf,
  pairsMissed,
  partnerOf,
  readTones,
  roundDone,
  TONES,
  toneRound,
  toneWords,
  withTones,
  type ToneMemory,
  type ToneWord,
} from "../../lib/tones";
import type { Card } from "../../lib/words";
import { AnswerCard, Verdict } from "../../ui/AnswerCard";
import { ICONS } from "../../ui/AudioButton";
import { Button } from "../../ui/Button";
import {
  Clip,
  HearBoth,
  HeardDone,
  HeardRounds,
  NO_SOUNDS,
  useHeardRound,
  type Prepared,
} from "./gameParts";
import { GameShell, RoundHeader } from "./GameShell";
import styles from "./games.module.css";
import { once } from "../../lib/once";
import { ToneShape } from "./ToneShape";
import { useInTurn } from "./useInTurn";

const ordinals = (tones: readonly number[]) => tones.map(ordinalOf).join(" + ");
const tonesWord = (tones: readonly number[]) =>
  `${ordinals(tones)} ${tones.length === 1 ? "tone" : "tones"}`;

// A round's words, and all a partner may come from. With no connection, only
// those whose recording is on the device.
type Words = Awaited<ReturnType<typeof prepare>>;

async function prepare(
  entries: readonly Entry[],
  cards: readonly Card[],
  level: number,
  memory: ToneMemory,
  items: readonly ReviewItem[],
) {
  const all = toneWords(entries, cards, level);
  const kept = navigator.onLine
    ? null
    : await clipsKept(all.map((word) => word.audio));
  const pool = kept ? all.filter((word) => kept.has(word.audio)) : all;
  const started = startedKeys(items);
  const words = toneRound(pool, { level, memory, started });
  void prefetchClips(clipsOf(words, pool));
  return { words, pool };
}

// One row of a missed word: what was picked, or what it was.
function Compared({
  right,
  tones,
  word,
  failed,
}: {
  right: boolean;
  tones: readonly number[];
  // Without one, the pick has its shapes only and nothing to play.
  word: ToneWord | undefined;
  failed: ReadonlySet<string>;
}) {
  return (
    <AnswerCard correct={right} className={styles.compared}>
      <div>
        <Verdict>
          {right ? "✓ It was" : "✕ You picked"} · {ordinals(tones)}
        </Verdict>
        <div className={styles.heard}>
          {tones.map((tone, i) => (
            <span key={i} className={styles.small}>
              <ToneShape tone={tone} drawn />
            </span>
          ))}
          {word && (
            <>
              <span lang="zh-CN" className={styles.zh}>
                {word.word}
              </span>
              <span className={styles.meaning}>
                <strong>{word.pinyin}</strong> {word.gloss}
              </span>
            </>
          )}
        </div>
      </div>
      {word && <Clip word={word} failed={failed} />}
    </AnswerCard>
  );
}

// One word, from its sound to its answer.
function Item({
  word,
  pool,
  onAnswer,
  onNext,
}: {
  word: ToneWord;
  pool: readonly ToneWord[];
  onAnswer: (picks: readonly number[]) => void;
  onNext: () => void;
}) {
  const [picks, setPicks] = useState<readonly (number | undefined)[]>(() =>
    word.tones.map(() => undefined),
  );
  const { playAll, refused, playing, heard, failed } = useInTurn();
  const next = useRef<HTMLButtonElement>(null);
  const picked = picks.filter((pick) => pick !== undefined);
  const done = picked.length === word.tones.length;
  const right = done && pairsMissed(word.tones, picked).length === 0;
  const two = word.tones.length === 2;
  const [first] = picked;
  const partner =
    done && !right && first !== undefined
      ? partnerOf(word, first, pool)
      : undefined;
  const clip = audioUrl(word.audio);
  // Nothing is answered before the word has begun to sound, and one that
  // cannot be played may be passed over.
  const sounded = heard.has(clip);
  const lost = !done && failed.has(clip);

  // As it appears. Where the browser wants a tap first, the speaker is there.
  useEffect(() => {
    playAll([clip]);
  }, [playAll, clip]);
  // What was tapped has gone: the way on takes its focus.
  useEffect(() => {
    if (done) next.current?.focus({ preventScroll: true });
  }, [done]);

  const pick = (tone: number) => {
    const slot = picks.indexOf(undefined);
    const after = picks.map((old, i) => (i === slot ? tone : old));
    setPicks(after);
    const all = after.filter((p) => p !== undefined);
    if (all.length < word.tones.length) return;
    const other =
      pairsMissed(word.tones, all).length > 0
        ? partnerOf(word, tone, pool)
        : undefined;
    // With the tap, so that the browser lets both sound.
    playAll(other ? [audioUrl(other.audio), clip] : [clip]);
    onAnswer(all);
  };

  const said = !done
    ? picked.length > 0
      ? `${String(picked.length)} of ${String(word.tones.length)} picked`
      : lost
        ? "The word could not be played"
        : ""
    : right
      ? `Correct, ${tonesWord(word.tones)}`
      : `Not right. You picked ${ordinals(picked)}, it was ${ordinals(word.tones)}`;

  return (
    <>
      <p role="status" className={styles.unseen}>
        {said}
      </p>
      {!done && (
        <>
          <section className={two ? styles.speakerLow : styles.speaker}>
            <button
              type="button"
              aria-label={lost ? "Play (could not play)" : "Play"}
              aria-pressed={playing}
              onClick={() => {
                playAll([clip]);
              }}
            >
              <svg aria-hidden="true" viewBox="0 0 24 24">
                <path d={ICONS[lost ? "failed" : "speaker"]} />
              </svg>
            </button>
            <p>
              {lost
                ? "Could not play. Tap to try again"
                : playing
                  ? "Playing…"
                  : "Tap to hear"}
            </p>
          </section>
          {two && (
            <div role="group" aria-label="Your answer" className={styles.pairs}>
              {picks.map((tone, i) => (
                <button
                  key={i}
                  type="button"
                  className={styles.slot}
                  data-next={i === picks.indexOf(undefined) || undefined}
                  aria-label={`Sound ${String(i + 1)}: ${
                    tone === undefined
                      ? "empty"
                      : `tone ${String(tone)}, take back`
                  }`}
                  onClick={() => {
                    setPicks(
                      picks.map((old, j) => (j === i ? undefined : old)),
                    );
                  }}
                  disabled={tone === undefined}
                >
                  <span aria-hidden="true">{i + 1}</span>
                  <ToneShape tone={tone} />
                  {tone !== undefined && <span aria-hidden="true">×</span>}
                </button>
              ))}
            </div>
          )}
          <div role="group" aria-label="Tones" className={styles.tones}>
            {TONES.map(({ tone, ordinal, name }) => (
              <button
                key={tone}
                type="button"
                aria-label={`Tone ${String(tone)}, ${name}`}
                disabled={!sounded}
                onClick={(event) => {
                  // A second tap on the same tone is a second syllable's: only
                  // on a word not begun may it be left over from "Next".
                  if (picked.length > 0) pick(tone);
                  else
                    once(() => {
                      pick(tone);
                    })(event.detail);
                }}
              >
                <ToneShape tone={tone} />
                <span>
                  {ordinal} · {name}
                </span>
              </button>
            ))}
          </div>
        </>
      )}
      {done && (
        <>
          {right ? (
            <section className={styles.hit}>
              <span className={styles.corner}>
                <Clip word={word} failed={failed} />
              </span>
              <p lang="zh-CN" className={styles.zh}>
                {word.word}
              </p>
              <p className={styles.pinyin}>{word.pinyin}</p>
              <p className={styles.gloss}>{word.gloss}</p>
              <AnswerCard correct className={styles.tonePill}>
                <Verdict>✓ {tonesWord(word.tones)}</Verdict>
                {word.tones.map((tone, i) => (
                  <span key={i} className={styles.small}>
                    <ToneShape tone={tone} drawn />
                  </span>
                ))}
              </AnswerCard>
            </section>
          ) : (
            <section className={styles.versus}>
              <Compared
                right={false}
                tones={picked}
                word={partner}
                failed={failed}
              />
              <Compared right tones={word.tones} word={word} failed={failed} />
              {partner && (
                <HearBoth
                  onClick={() => {
                    playAll([audioUrl(partner.audio), clip]);
                  }}
                />
              )}
            </section>
          )}
          {word.note && <p className={styles.note}>{NOTES[word.note]}</p>}
          {refused && <p className={styles.note}>Tap a speaker to hear.</p>}
        </>
      )}
      {(done || lost) && (
        <div className={styles.foot}>
          <Button
            key={done ? "next" : "skip"}
            ref={next}
            onClick={once(onNext)}
          >
            {done ? "Next" : "Skip this word"}
          </Button>
        </div>
      )}
    </>
  );
}

function Round({
  level,
  words,
  pool,
  memory,
  onSave,
  onLeave,
  onEnd,
  onAgain,
}: {
  level: number;
  words: readonly ToneWord[];
  pool: readonly ToneWord[];
  memory: ToneMemory;
  onSave: (change: (memory: ToneMemory) => ToneMemory) => void;
  onLeave: () => void;
  // Makes the next round, so that its clips are fetched while this one's end
  // is read.
  onEnd: (memory: ToneMemory) => Prepared<Words>;
  onAgain: (next: Prepared<Words>) => void;
}) {
  const {
    item,
    again,
    count,
    turn,
    misses,
    end,
    miss,
    advance,
    skipped,
    heardAnswer,
    pass,
  } = useHeardRound<ToneWord, Prepared<Words>, { picks: readonly number[] }>(
    words,
  );

  // With no word answered there is no score, and nothing changes. With one
  // passed over, the step stays and no pair fades.
  const finish = (passed: ReadonlySet<string>) => {
    if (passed.size === words.length) return { line: NO_SOUNDS };
    const missed = new Set(
      misses.flatMap((m) => pairsMissed(m.item.tones, m.picks)),
    );
    const done = (kept: ToneMemory) =>
      passed.size === 0 ? roundDone(kept, misses.length, missed) : kept;
    onSave(done);
    const after = done(memory);
    return { line: nextLine(after), next: onEnd(after) };
  };

  if (end)
    return (
      <HeardDone
        words={words}
        skipped={skipped}
        end={end}
        onAgain={onAgain}
        onLeave={onLeave}
      />
    );
  if (!item) return null;

  return (
    <>
      <RoundHeader
        title="Tones"
        item="word"
        level={level}
        again={again}
        count={count}
        total={words.length}
        turn={turn}
        onLeave={onLeave}
      />
      <Item
        key={turn}
        word={item}
        pool={pool}
        onAnswer={(picks) => {
          heardAnswer();
          if (again) return;
          const at = Date.now();
          onSave((kept) => answered(kept, item, picks, at));
          if (pairsMissed(item.tones, picks).length > 0) miss({ item, picks });
        }}
        onNext={() => {
          const passed = pass(item.id, again);
          advance(() => finish(passed));
        }}
      />
    </>
  );
}

const loadTones = () => toneList.load();
const there = () => toneList.there;

export function Tones() {
  return (
    <GameShell there={there} load={loadTones}>
      {({ level, cards, data, items, kept, onSave, onLeave }) => (
        <HeardRounds
          title="Tones"
          memory={readTones(kept)}
          prepare={(from) => prepare(data, cards, level, from, items)}
          onLeave={onLeave}
        >
          {({ words, pool }, turns) => (
            <Round
              key={turns.n}
              level={level}
              words={words}
              pool={pool}
              memory={readTones(kept)}
              onSave={(next) => {
                onSave(withTones(next));
              }}
              onLeave={onLeave}
              onEnd={turns.onEnd}
              onAgain={turns.onAgain}
            />
          )}
        </HeardRounds>
      )}
    </GameShell>
  );
}
