// The Tones game (docs/vocabulary.md 5.7): a word sounds and the learner picks
// its tones. Neither its characters nor its pinyin are on the page before the
// answer.

import { useEffect, useRef, useState } from "react";
import { Navigate } from "react-router";
import {
  useGames,
  useProfile,
  useReviewItems,
  type ReviewItem,
} from "../../data/functions";
import { audioUrl, prefetchClips } from "../../lib/audio";
import type { ToneWord as Entry } from "../../lib/content-types";
import { chime } from "../../lib/chime";
import { toneList } from "../../lib/gameFiles";
import { startedKeys, turnOf } from "../../lib/games";
import { byId } from "../../lib/levels";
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
import { AudioButton } from "../../ui/AudioButton";
import { Button } from "../../ui/Button";
import { EmptyState } from "../../ui/EmptyState";
import { useScreenHeading } from "../../ui/focus";
import { Loading } from "../../ui/Loading";
import { ProgressHeader } from "../../ui/ProgressHeader";
import { SectionBackground } from "../../ui/SectionBackground";
import { useLeave } from "../../ui/useLeave";
import { useLoaded, WhenRead } from "../../ui/WhenRead";
import styles from "./games.module.css";
import { RoundDone } from "./RoundDone";
import { ToneShape } from "./ToneShape";
import { useInTurn } from "./useInTurn";
import { WithCards } from "./WithCards";

const BACK = "Back to Games";

const ordinals = (tones: readonly number[]) => tones.map(ordinalOf).join(" + ");
const tonesWord = (tones: readonly number[]) =>
  `${ordinals(tones)} ${tones.length === 1 ? "tone" : "tones"}`;

// A round's words, and all a partner may come from. With no connection, only
// those whose recording is on the device.
type Prepared = () => ReturnType<typeof prepare>;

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
}: {
  right: boolean;
  tones: readonly number[];
  // Without one, the pick has its shapes only and nothing to play.
  word: ToneWord | undefined;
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
            <span lang="zh-CN" className={styles.zh}>
              {word.word}
            </span>
          )}
        </div>
        {word && (
          <p className={styles.meaning}>
            <strong>{word.pinyin}</strong> {word.gloss}
          </p>
        )}
      </div>
      {word && (
        <AudioButton
          src={audioUrl(word.audio)}
          label={`${word.word} ${word.pinyin}`}
          compact
        />
      )}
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
  const { playAll, refused } = useInTurn();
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
          <section className={styles.speaker}>
            <button
              type="button"
              aria-label="Play"
              onClick={() => {
                playAll([clip]);
              }}
            >
              <svg aria-hidden="true" viewBox="0 0 24 24">
                <path d="M4 9v6h4l5 4V5L8 9H4zM16.5 8.5a5 5 0 0 1 0 7M19 6a9 9 0 0 1 0 12" />
              </svg>
            </button>
            <p>Tap to hear</p>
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
                onClick={() => {
                  pick(tone);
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
        <section className={styles.answer}>
          {right ? (
            <div className={styles.hit}>
              <AudioButton
                src={clip}
                label={`${word.word} ${word.pinyin}`}
                compact
              />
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
            </div>
          ) : (
            <>
              <Compared right={false} tones={picked} word={partner} />
              <Compared right tones={word.tones} word={word} />
              {partner && (
                <Button
                  variant="tinted"
                  onClick={() => {
                    playAll([audioUrl(partner.audio), clip]);
                  }}
                >
                  Hear both
                </Button>
              )}
            </>
          )}
          {word.note && <p className={styles.note}>{NOTES[word.note]}</p>}
          {refused && <p className={styles.note}>Tap a speaker to hear.</p>}
        </section>
      )}
      {done && (
        <div className={styles.foot}>
          <Button
            ref={next}
            onClick={(clicks) => {
              // The second click of a double tap would skip what comes next.
              if (clicks < 2) onNext();
            }}
          >
            Next
          </Button>
        </div>
      )}
    </>
  );
}

// What a screen reader is told of each new word, and where the focus goes.
function Label({ children }: { children: string }) {
  const heading = useScreenHeading("Tones");
  return (
    <h1 ref={heading} tabIndex={-1} className={styles.unseen}>
      {children}
    </h1>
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
  onEnd: (memory: ToneMemory) => Prepared;
  onAgain: (next: Prepared) => void;
}) {
  const [turn, setTurn] = useState(0);
  // The first answers that were wrong.
  const [misses, setMisses] = useState<
    readonly { word: ToneWord; picks: readonly number[] }[]
  >([]);
  // Once the round is over: what the game remembers, and the round after it.
  const [end, setEnd] = useState<{ memory: ToneMemory; next: Prepared }>();
  const { item, again, count } = turnOf(
    words,
    misses.map((miss) => miss.word),
    turn,
  );

  if (end)
    return (
      <RoundDone
        stamps={words}
        next={nextLine(end.memory)}
        onAgain={() => {
          onAgain(end.next);
        }}
        onDone={onLeave}
      />
    );
  if (!item) return null;

  const name = `TONES · ${byId(level).label}${again ? " · AGAIN" : ""}`;
  return (
    <>
      <ProgressHeader
        backLabel={BACK}
        onBack={onLeave}
        label={name}
        current={count}
        total={words.length}
      />
      <Label key={`label ${String(turn)}`}>
        {`Tones, ${byId(level).label}${again ? ", again" : ""}: word ${String(count)} of ${String(words.length)}`}
      </Label>
      <Item
        key={turn}
        word={item}
        pool={pool}
        onAnswer={(picks) => {
          if (again) return;
          const at = Date.now();
          onSave((kept) => answered(kept, item, picks, at));
          if (pairsMissed(item.tones, picks).length > 0)
            setMisses([...misses, { word: item, picks }]);
        }}
        onNext={() => {
          scrollTo(0, 0);
          if (turn + 1 < words.length + misses.length) {
            setTurn(turn + 1);
            return;
          }
          chime();
          const missed = new Set(
            misses.flatMap((m) => pairsMissed(m.word.tones, m.picks)),
          );
          const finish = (kept: ToneMemory) =>
            roundDone(kept, misses.length, missed);
          onSave(finish);
          const after = finish(memory);
          setEnd({ memory: after, next: onEnd(after) });
        }}
      />
    </>
  );
}

// Each round is made once, when its turn comes: what it stores does not change
// it.
function Session({
  level,
  cards,
  entries,
  items,
  memory,
  onSave,
  onLeave,
}: {
  level: number;
  cards: readonly Card[];
  entries: readonly Entry[];
  items: readonly ReviewItem[];
  memory: ToneMemory;
  onSave: (change: (memory: ToneMemory) => ToneMemory) => void;
  onLeave: () => void;
}) {
  // One reading of a round, made when first asked for.
  const make = (from: ToneMemory) => {
    let made: ReturnType<typeof prepare> | undefined;
    return () => (made ??= prepare(entries, cards, level, from, items));
  };
  const [round, setRound] = useState(() => ({ n: 0, load: make(memory) }));
  const read = useLoaded(round.load);
  return (
    <WhenRead value={read} failure="The game could not be loaded.">
      {({ words, pool }) =>
        words.length > 0 ? (
          <Round
            key={round.n}
            level={level}
            words={words}
            pool={pool}
            memory={memory}
            onSave={onSave}
            onLeave={onLeave}
            onEnd={(after) => {
              const next = make(after);
              // A failure is said when the round is asked for.
              next().catch(() => undefined);
              return next;
            }}
            onAgain={(next) => {
              // One made ahead may ask for clips that cannot be had by now:
              // with no connection it is made again.
              const load = navigator.onLine ? next : make(memory);
              setRound({ n: round.n + 1, load });
              scrollTo(0, 0);
            }}
          />
        ) : (
          <>
            <Label>Tones</Label>
            <EmptyState
              title="No sounds yet"
              action={<Button onClick={onLeave}>Back to Games</Button>}
            >
              Connect once to get the sounds.
            </EmptyState>
          </>
        )
      }
    </WhenRead>
  );
}

export function Tones() {
  const level = useProfile()?.hskLevel;
  const items = useReviewItems("word");
  const [kept, change] = useGames();
  const entries = useLoaded(toneList.load);
  const leave = useLeave("/vocabulary/games");

  if (!toneList.there) return <Navigate to="/vocabulary" replace />;
  return (
    <SectionBackground section="vocabulary">
      {level && items && kept !== undefined ? (
        <WithCards key={level} level={level}>
          {(cards) => (
            <WhenRead value={entries} failure="The game could not be loaded.">
              {(entries) => (
                <Session
                  level={level}
                  cards={cards}
                  entries={entries}
                  items={items}
                  memory={readTones(kept)}
                  onSave={(next) => void change(withTones(next))}
                  onLeave={leave}
                />
              )}
            </WhenRead>
          )}
        </WithCards>
      ) : (
        <Loading />
      )}
    </SectionBackground>
  );
}
