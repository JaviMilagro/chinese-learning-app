// The game Build the sentence (docs/vocabulary.md 5.7): the learner puts the
// tiles of a sentence in order, and is shown its pattern.

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { flushSync } from "react-dom";
import type { ReviewItem } from "../../data/functions";
import { audioUrl, prefetchClips } from "../../lib/audio";
import type {
  GameSentence as Sentence,
  SentenceRule as Rule,
} from "../../lib/content-types";
import { sentenceList } from "../../lib/gameFiles";
import { startedKeys } from "../../lib/games";
import { once } from "../../lib/once";
import {
  blocksOf,
  buildDone,
  buildLine,
  built,
  dealt,
  isRight,
  isSpoken,
  lineOf,
  otherOrder,
  readBuild,
  sentenceRound,
  stampOf,
  stepOf,
  whyLines,
  withBuild,
  type BuildMemory,
} from "../../lib/sentences";
import { AnswerCard, Verdict } from "../../ui/AnswerCard";
import { AudioButton } from "../../ui/AudioButton";
import { Pattern as Marked } from "../../ui/Pattern";
import { Button } from "../../ui/Button";
import styles from "./build.module.css";
import { GameShell, RoundHeader } from "./GameShell";
import shared from "./games.module.css";
import { RoundDone } from "./RoundDone";
import { useRoom } from "./useRoom";
import { useRound, useRounds } from "./useRound";

const TITLE = "Build the sentence";

type Tile = Sentence["tiles"][number];

// The tiles of the answer by their clause, each part with its label.
function Pattern({
  sentence,
  order,
  rises,
}: {
  sentence: Sentence;
  order: readonly number[];
  rises: boolean;
}) {
  const blocks = blocksOf(sentence, order);
  // Each part rises after the one before it, through both blocks.
  const parts = blocks.flatMap((block) => block.tiles);
  return (
    <div className={styles.pattern} data-rises={rises || undefined}>
      {blocks.map(({ clause, label, tiles }) => (
        <div key={clause} className={label ? styles.block : undefined}>
          {label && <p className={styles.blockName}>{label}</p>}
          <ul className={styles.parts} aria-label={label ?? "Pattern"}>
            {tiles.map((tile) => (
              <li
                key={tile.hanzi + String(parts.indexOf(tile))}
                style={{
                  animationDelay: `${String(parts.indexOf(tile) * 80)}ms`,
                }}
              >
                <span className={styles.role}>{tile.role}</span>
                <span lang="zh-CN" className={styles.zh}>
                  {tile.hanzi}
                </span>
                <span className={styles.pinyin}>{tile.pinyin}</span>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

// What is under the English sentence once it has been checked.
function Result({
  sentence,
  order,
  rules,
}: {
  sentence: Sentence;
  order: readonly number[];
  rules: readonly Rule[];
}) {
  const right = isRight(sentence, order);
  const recorded = sentence.orders[0] ?? order;
  const shown = right ? order : recorded;
  const also = right ? otherOrder(sentence, order) : undefined;
  const taught = (
    <>
      <Pattern sentence={sentence} order={shown} rises={right} />
      {whyLines(sentence, shown, rules).map((line) => (
        <p key={line} className={styles.why}>
          <Marked text={line} prose />
        </p>
      ))}
      {also && (
        <p className={styles.also}>
          <Marked text={also} prose />
        </p>
      )}
      {sentence.audio && (
        <div>
          <AudioButton
            // On its own, when the learner was right.
            autoPlay={right}
            src={audioUrl(sentence.audio)}
            label={lineOf(sentence, recorded)}
          />
        </div>
      )}
    </>
  );
  // Said too, though not usually: the usual order is shown, with no verdict.
  if (isSpoken(sentence, order))
    return (
      <section className={styles.say}>
        <h2>You may hear this. The usual order:</h2>
        {taught}
      </section>
    );
  return right ? (
    <AnswerCard correct className={styles.result}>
      <Verdict>✓ Correct</Verdict>
      {taught}
    </AnswerCard>
  ) : (
    <>
      <AnswerCard correct={false}>
        <Verdict>✕ Not this order</Verdict>
        <p lang="zh-CN" className={styles.own}>
          {lineOf(sentence, order)}
        </p>
      </AnswerCard>
      <section className={styles.say}>
        <h2>Say it like this</h2>
        {taught}
      </section>
    </>
  );
}

// A tile to tap: among the words to place it, in the sentence to take it back.
function WordTile({
  tile,
  index,
  pinyin,
  onTap,
}: {
  tile: Tile;
  index: number;
  pinyin: boolean;
  onTap: (index: number, button: HTMLElement, clicks: number) => void;
}) {
  return (
    <button
      type="button"
      lang="zh-CN"
      data-tile={index}
      className={styles.tile}
      onClick={(event) => {
        onTap(index, event.currentTarget, event.detail);
      }}
    >
      <span>{tile.hanzi}</span>
      {pinyin && <small aria-hidden="true">{tile.pinyin}</small>}
    </button>
  );
}

// Where the focus goes once a tile has gone from where it was tapped.
type Next = { tile: number } | "check";

// One sentence, from its tiles to its pattern.
function Item({
  sentence,
  rules,
  pinyin,
  onAnswer,
  onNext,
}: {
  sentence: Sentence;
  rules: readonly Rule[];
  // Under the tiles before the answer: the exam of HSK 3 has none.
  pinyin: boolean;
  onAnswer: (missed: boolean) => void;
  onNext: () => void;
}) {
  const [offered] = useState(() => dealt(sentence));
  // The places of the sentence: a null is a gap a tile was taken back from.
  const [slots, setSlots] = useState<readonly (number | null)[]>([]);
  const [touched, setTouched] = useState(false);
  const [checked, setChecked] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const next = useRef<HTMLButtonElement>(null);
  const check = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const pool = useRef<HTMLDivElement>(null);
  const room = useRoom(box, pool);
  // The tile on the move, where it was, and where the focus goes after it.
  const moving = useRef<{ tile: number; from: DOMRect; then: Next }>(undefined);
  const placed = slots.filter((slot) => slot !== null);
  const all = sentence.tiles.length;
  const right = checked && isRight(sentence, placed);
  const spoken = checked && isSpoken(sentence, placed);

  useLayoutEffect(() => {
    const move = moving.current;
    if (!move) return;
    moving.current = undefined;
    const button = (tile: number) =>
      root.current?.querySelector<HTMLButtonElement>(
        `button[data-tile="${String(tile)}"]`,
      );
    // It slides from where it was to where it is.
    const moved = button(move.tile);
    if (moved) {
      const to = moved.getBoundingClientRect();
      moved.style.setProperty("--x", `${String(move.from.left - to.left)}px`);
      moved.style.setProperty("--y", `${String(move.from.top - to.top)}px`);
      moved.dataset.slides = "";
    }
    const target =
      move.then === "check"
        ? check.current?.querySelector("button")
        : button(move.then.tile);
    target?.focus({ preventScroll: true });
  }, [slots]);
  useEffect(() => {
    if (checked) next.current?.focus({ preventScroll: true });
  }, [checked]);

  const move = (
    tile: number,
    button: HTMLElement,
    after: readonly (number | null)[],
    then: Next,
  ) => {
    moving.current = { tile, from: button.getBoundingClientRect(), then };
    setSlots(after);
    setTouched(true);
  };

  const place = (tile: number, button: HTMLElement) => {
    const gap = slots.indexOf(null);
    const after =
      gap < 0 ? [...slots, tile] : slots.map((s, i) => (i === gap ? tile : s));
    // On to the next tile still offered, round to the first.
    const at = offered.indexOf(tile);
    const left = [...offered.slice(at + 1), ...offered.slice(0, at)].find(
      (other) => !after.includes(other),
    );
    move(tile, button, after, left === undefined ? "check" : { tile: left });
  };

  const take = (tile: number, button: HTMLElement) => {
    const after = slots.map((s) => (s === tile ? null : s));
    while (after.length > 0 && after.at(-1) === null) after.pop();
    move(tile, button, after, { tile });
  };

  const said = checked
    ? right
      ? `Correct: ${lineOf(sentence, placed)}`
      : `${spoken ? "You may hear this. The usual order:" : "Not this order. Say it like this:"} ${lineOf(sentence, sentence.orders[0] ?? placed)}`
    : touched
      ? `${String(placed.length)} of ${String(all)} placed`
      : "";

  return (
    <div ref={root} className={styles.item}>
      <p role="status" className={shared.unseen}>
        {said}
      </p>
      <p className={checked ? styles.asked : styles.english}>
        {sentence.english}
      </p>
      {checked ? (
        <Result sentence={sentence} order={placed} rules={rules} />
      ) : (
        <>
          <div
            ref={box}
            role="group"
            aria-label="Your sentence"
            className={styles.answer}
            style={{ "--room": `${String(room)}px` } as CSSProperties}
          >
            {slots.map((index, i) =>
              index === null ? (
                <span
                  key={`gap ${String(i)}`}
                  className={styles.gap}
                  aria-hidden="true"
                />
              ) : (
                <WordTile
                  key={index}
                  tile={sentence.tiles[index] as Tile}
                  index={index}
                  pinyin={pinyin}
                  // A long tile leaves a narrower gap, and the next slides
                  // under the finger: another button.
                  onTap={(tile, button, clicks) => {
                    once(() => {
                      take(tile, button);
                    })(clicks);
                  }}
                />
              ),
            )}
          </div>
          <div
            ref={pool}
            role="group"
            aria-label="Words"
            className={styles.words}
          >
            {offered.map((index) =>
              placed.includes(index) ? (
                // The tile's place keeps its size and shows nothing.
                <span
                  key={`place ${String(index)}`}
                  className={styles.place}
                  aria-hidden="true"
                >
                  <span lang="zh-CN">{sentence.tiles[index]?.hanzi}</span>
                  {pinyin && <small>{sentence.tiles[index]?.pinyin}</small>}
                </span>
              ) : (
                <WordTile
                  key={index}
                  tile={sentence.tiles[index] as Tile}
                  index={index}
                  pinyin={pinyin}
                  onTap={(tile, button, clicks) => {
                    // Before the first one, a double tap on Next may have
                    // landed here. After it, tiles may be tapped quickly.
                    const put = () => {
                      place(tile, button);
                    };
                    if (touched) put();
                    else once(put)(clicks);
                  }}
                />
              ),
            )}
          </div>
        </>
      )}
      <div ref={check} className={styles.foot} data-long={checked || undefined}>
        {checked ? (
          <Button key="next" ref={next} onClick={once(onNext)}>
            Next
          </Button>
        ) : (
          <Button
            key="check"
            disabled={placed.length < all}
            onClick={() => {
              // With the tap, so that the browser lets the recording sound.
              flushSync(() => {
                setChecked(true);
              });
              onAnswer(
                !isRight(sentence, placed) && !isSpoken(sentence, placed),
              );
              scrollTo(0, 0);
            }}
          >
            Check
          </Button>
        )}
      </div>
    </div>
  );
}

// A round's sentences. Their recordings are fetched as soon as it is made.
function make(
  sentences: readonly Sentence[],
  level: number,
  memory: BuildMemory,
  items: readonly ReviewItem[],
) {
  const round = sentenceRound(sentences, {
    level,
    memory,
    started: startedKeys(items),
  });
  void prefetchClips(round.map((sentence) => sentence.audio));
  return round;
}

function Round({
  level,
  sentences,
  rules,
  words,
  memory,
  onSave,
  onLeave,
  onEnd,
  onAgain,
}: {
  level: number;
  sentences: readonly Sentence[];
  rules: readonly Rule[];
  // Each card's word, by its id.
  words: ReadonlyMap<string, string>;
  memory: BuildMemory;
  onSave: (change: (memory: BuildMemory) => BuildMemory) => void;
  onLeave: () => void;
  // Makes the next round, so that its clips are fetched while this one's end
  // is read.
  onEnd: (memory: BuildMemory) => readonly Sentence[];
  onAgain: (next: readonly Sentence[]) => void;
}) {
  const { item, again, count, turn, misses, end, miss, advance } = useRound<
    Sentence,
    readonly Sentence[]
  >(sentences);

  if (end) {
    const { next = [] } = end;
    return (
      <RoundDone
        stamps={sentences.map((s) => ({ id: s.id, word: stampOf(s, words) }))}
        next={end.line}
        onAgain={() => {
          onAgain(next);
        }}
        onDone={onLeave}
      />
    );
  }
  if (!item) return null;

  const total = sentences.length;
  const finish = () => {
    const done = (kept: BuildMemory) =>
      buildDone(kept, level, total - misses.length, total);
    onSave(done);
    const after = done(memory);
    return {
      line: buildLine(stepOf(memory, level), stepOf(after, level)),
      next: onEnd(after),
    };
  };
  return (
    <>
      <RoundHeader
        title={TITLE}
        item="sentence"
        level={level}
        again={again}
        count={count}
        total={total}
        turn={turn}
        onLeave={onLeave}
      />
      <Item
        key={turn}
        sentence={item}
        rules={rules}
        pinyin={level < 3}
        onAnswer={(missed) => {
          if (again) return;
          const at = Date.now();
          onSave((kept) => built(kept, item.id, missed, at));
          if (missed) miss({ item });
        }}
        onNext={() => {
          advance(finish);
        }}
      />
    </>
  );
}

// Each round is made once, when its turn comes: what it stores does not change
// it.
function Session({
  level,
  sentences,
  rules,
  words,
  items,
  memory,
  onSave,
  onLeave,
}: {
  level: number;
  sentences: readonly Sentence[];
  rules: readonly Rule[];
  words: ReadonlyMap<string, string>;
  items: readonly ReviewItem[];
  memory: BuildMemory;
  onSave: (change: (memory: BuildMemory) => BuildMemory) => void;
  onLeave: () => void;
}) {
  const [round, again] = useRounds<readonly Sentence[]>(() =>
    make(sentences, level, memory, items),
  );
  return (
    <Round
      key={round.n}
      level={level}
      sentences={round.value}
      rules={rules}
      words={words}
      memory={memory}
      onSave={onSave}
      onLeave={onLeave}
      onEnd={(after) => make(sentences, level, after, items)}
      onAgain={again}
    />
  );
}

const load = (level: number) => sentenceList.load(level);
const there = (level: number) => sentenceList.there(level);

export function Build() {
  return (
    <GameShell there={there} load={load}>
      {({ level, cards, data, items, kept, onSave, onLeave }) => (
        <Session
          key={level}
          level={level}
          sentences={data.sentences}
          rules={data.rules}
          words={new Map(cards.map((card) => [card.id, card.word]))}
          items={items}
          memory={readBuild(kept)}
          onSave={(next) => {
            onSave(withBuild(next));
          }}
          onLeave={onLeave}
        />
      )}
    </GameShell>
  );
}
