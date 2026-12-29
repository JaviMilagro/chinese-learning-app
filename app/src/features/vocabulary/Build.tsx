// The game Build the sentence (docs/vocabulary.md 5.7): the learner puts the
// tiles of a sentence in order, and is shown its pattern.

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { ReviewItem } from "../../data/functions";
import { audioUrl, prefetchClips } from "../../lib/audio";
import type {
  GameSentence as Sentence,
  SentenceRule as Rule,
} from "../../lib/content-types";
import { chime } from "../../lib/chime";
import { sentenceList } from "../../lib/gameFiles";
import { startedKeys, turnOf } from "../../lib/games";
import { byId } from "../../lib/levels";
import {
  blocksOf,
  buildDone,
  buildLine,
  built,
  dealt,
  isRight,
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
import { Button } from "../../ui/Button";
import { ProgressHeader } from "../../ui/ProgressHeader";
import styles from "./build.module.css";
import { GameShell, ItemLabel } from "./GameShell";
import shared from "./games.module.css";
import { RoundDone } from "./RoundDone";
import { useInTurn } from "./useInTurn";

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
          {line}
        </p>
      ))}
      {also && <p className={styles.also}>{also}</p>}
      {sentence.audio && (
        <div>
          <AudioButton
            src={audioUrl(sentence.audio)}
            label={lineOf(sentence, recorded)}
          />
        </div>
      )}
    </>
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
  onTap: (index: number, button: HTMLElement) => void;
}) {
  return (
    <button
      type="button"
      lang="zh-CN"
      data-tile={index}
      className={styles.tile}
      onClick={(event) => {
        onTap(index, event.currentTarget);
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
  const { playAll } = useInTurn();
  const root = useRef<HTMLDivElement>(null);
  const next = useRef<HTMLButtonElement>(null);
  const check = useRef<HTMLDivElement>(null);
  // The tile on the move, where it was, and where the focus goes after it.
  const moving = useRef<{ tile: number; from: DOMRect; then: Next }>(undefined);
  const placed = slots.filter((slot) => slot !== null);
  const all = sentence.tiles.length;
  const right = checked && isRight(sentence, placed);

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
      : `Not this order. Say it like this: ${lineOf(sentence, sentence.orders[0] ?? placed)}`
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
            role="group"
            aria-label="Your sentence"
            className={styles.answer}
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
                  onTap={take}
                />
              ),
            )}
          </div>
          <div role="group" aria-label="Words" className={styles.words}>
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
                  onTap={place}
                />
              ),
            )}
          </div>
        </>
      )}
      <div ref={check} className={styles.foot} data-long={checked || undefined}>
        {checked ? (
          <Button
            key="next"
            ref={next}
            onClick={(clicks) => {
              // The second click of a double tap would skip what comes next.
              if (clicks < 2) onNext();
            }}
          >
            Next
          </Button>
        ) : (
          <Button
            key="check"
            disabled={placed.length < all}
            onClick={() => {
              const correct = isRight(sentence, placed);
              setChecked(true);
              // With the tap, so that the browser lets it sound.
              if (correct && sentence.audio)
                playAll([audioUrl(sentence.audio)]);
              onAnswer(!correct);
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
    started: startedKeys(items, Date.now()),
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
  const [turn, setTurn] = useState(0);
  // The sentences whose first answer was wrong.
  const [misses, setMisses] = useState<readonly Sentence[]>([]);
  const [end, setEnd] = useState<{
    line: string;
    next: readonly Sentence[];
  }>();
  const { item, again, count } = turnOf(sentences, misses, turn);

  if (end)
    return (
      <RoundDone
        stamps={sentences.map((s) => ({ id: s.id, word: stampOf(s, words) }))}
        next={end.line}
        onAgain={() => {
          onAgain(end.next);
        }}
        onDone={onLeave}
      />
    );
  if (!item) return null;

  const { label } = byId(level);
  const total = sentences.length;
  return (
    <>
      <ProgressHeader
        backLabel="Back to Games"
        onBack={onLeave}
        label={`BUILD · ${label}${again ? " · AGAIN" : ""}`}
        current={count}
        total={total}
      />
      <ItemLabel key={`label ${String(turn)}`} title={TITLE}>
        {`${TITLE}, ${label}${again ? ", again" : ""}: sentence ${String(count)} of ${String(total)}`}
      </ItemLabel>
      <Item
        key={turn}
        sentence={item}
        rules={rules}
        pinyin={level < 3}
        onAnswer={(missed) => {
          if (again) return;
          const at = Date.now();
          onSave((kept) => built(kept, item.id, missed, at));
          if (missed) setMisses([...misses, item]);
        }}
        onNext={() => {
          scrollTo(0, 0);
          if (turn + 1 < total + misses.length) {
            setTurn(turn + 1);
            return;
          }
          chime();
          const finish = (kept: BuildMemory) =>
            buildDone(kept, level, total - misses.length, total);
          onSave(finish);
          const after = finish(memory);
          setEnd({
            line: buildLine(stepOf(memory, level), stepOf(after, level)),
            next: onEnd(after),
          });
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
  const [round, setRound] = useState<{
    n: number;
    sentences: readonly Sentence[];
  }>(() => ({
    n: 0,
    sentences: make(sentences, level, memory, items),
  }));
  return (
    <Round
      key={round.n}
      level={level}
      sentences={round.sentences}
      rules={rules}
      words={words}
      memory={memory}
      onSave={onSave}
      onLeave={onLeave}
      onEnd={(after) => make(sentences, level, after, items)}
      onAgain={(next) => {
        setRound({ n: round.n + 1, sentences: next });
        scrollTo(0, 0);
      }}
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
