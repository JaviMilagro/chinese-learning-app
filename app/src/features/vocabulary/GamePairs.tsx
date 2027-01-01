// The Pairs game (docs/vocabulary.md 5.7): words on the left, meanings on the
// right, joined by tapping one of each.

import { useEffect, useState } from "react";
import groups from "../../../../data/content/characters/groups.json";
import { audioUrl, prefetchClips } from "../../lib/audio";
import { chime } from "../../lib/chime";
import { gameWords, rankWords, roundLine } from "../../lib/games";
import {
  pairAnswered,
  pairBoards,
  pairsDone,
  pairsStep,
  readPairs,
  retryBoard,
  withPairs,
  type Alikes,
  type Board,
  type PairsMemory,
} from "../../lib/gamesPairs";
import { lookalikeChars } from "../../lib/gamesSounds";
import { byId } from "../../lib/levels";
import { once } from "../../lib/once";
import { shuffled } from "../../lib/shuffle";
import { answerTone, toneVariables } from "../../lib/theme";
import { synonymGroups, type Card } from "../../lib/words";
import { answerWord, type ReviewItem } from "../../data/functions";
import { Button } from "../../ui/Button";
import notice from "../../ui/AudioNotice.module.css";
import { ProgressHeader } from "../../ui/ProgressHeader";
import { useToast } from "../../ui/Toast";
import { cardsThere } from "./gameList";
import { GameShell, ItemLabel } from "./GameShell";
import styles from "./gamesPairs.module.css";
import { RoundDone } from "./RoundDone";
import { RoundMarks } from "./RoundMarks";
import { useInTurn } from "./useInTurn";
import { useRounds } from "./useRound";

type Side = "word" | "meaning";

// How a tile stands: tapped and waiting for its other half, joined by the
// learner, joined for them, part of a wrong join, or a meaning left over.
type State = "chosen" | "right" | "shown" | "wrong" | "spare" | undefined;

const MARKS = { right: "✓", wrong: "✕" } as const;
const TOLD = {
  chosen: "",
  right: ", joined",
  shown: ", joined",
  wrong: ", not a pair",
  spare: ", left over",
} as const;

function Tile({
  side,
  card,
  state,
  pinyin,
  onTap,
}: {
  side: Side;
  card: Card;
  state: State;
  // Whether the pinyin shows before the word is joined.
  pinyin: boolean;
  onTap: (clicks: number) => void;
}) {
  const joined = state === "right" || state === "shown";
  const done = joined || state === "spare";
  const mark = state === "right" || state === "wrong" ? MARKS[state] : null;
  return (
    <button
      type="button"
      className={styles.tile}
      data-state={state}
      style={
        state === "right" || state === "wrong"
          ? toneVariables(answerTone[state === "right" ? "correct" : "wrong"])
          : undefined
      }
      aria-pressed={done ? undefined : state === "chosen"}
      aria-disabled={done || undefined}
      onClick={(event) => {
        onTap(event.detail);
      }}
    >
      {mark && (
        <span className={styles.mark} aria-hidden="true">
          {mark}
        </span>
      )}
      {side === "word" ? (
        <>
          <span lang="zh-CN" className={styles.word}>
            {card.word}
          </span>
          {(pinyin || joined) && (
            <span className={styles.pinyin}>{card.pinyin}</span>
          )}
        </>
      ) : (
        <>
          {joined && (
            <span lang="zh-CN" className={styles.of}>
              {card.word}
            </span>
          )}
          <span>{card.gloss}</span>
        </>
      )}
      {state && <span className={styles.unseen}>{TOLD[state]}</span>}
    </button>
  );
}

// Stored as it is given, so that leaving half way keeps it. A failure is said
// by the app.
const answered = (word: Card, right: boolean) =>
  void answerWord(word, right, "pairs").catch(() => undefined);

// One board, from its tiles to the way on.
function Words({
  board,
  pinyin,
  nextLabel,
  countSaid,
  onJoin,
  onMiss,
  onNext,
}: {
  board: Board<Card>;
  pinyin: boolean;
  nextLabel: string;
  // What is told of the count after a join, if it counts.
  countSaid: string;
  onJoin: (card: Card) => void;
  onMiss: (card: Card) => void;
  onNext: () => void;
}) {
  const [left] = useState(() => shuffled(board.words, Math.random));
  const [right] = useState(() =>
    shuffled(
      board.spare ? [...board.words, board.spare] : board.words,
      Math.random,
    ),
  );
  const [joined, setJoined] = useState<ReadonlyMap<string, "right" | "shown">>(
    new Map(),
  );
  const [chosen, setChosen] = useState<{ side: Side; card: Card }>();
  const [wrong, setWrong] = useState<{ word: Card; meaning: Card }>();
  // The words already in one wrong join.
  const [tried, setTried] = useState<ReadonlySet<string>>(new Set());
  const [said, setSaid] = useState("");
  const [touched, setTouched] = useState(false);
  const { playAll, failed } = useInTurn();
  const [toast, say] = useToast("log");
  // With no connection the app's own notice says it (docs/vocabulary.md 9.5).
  useEffect(() => {
    if (failed.size > 0 && navigator.onLine) say("Audio unavailable");
  }, [failed, say]);
  const over = joined.size === board.words.length;

  const hear = (card: Card) => {
    if (card.audio.word) playAll([audioUrl(card.audio.word)]);
  };
  const join = (card: Card, how: "right" | "shown") => {
    setJoined(new Map([...joined, [card.id, how]]));
    hear(card);
    setSaid(
      `${how === "right" ? "" : "It was: "}${card.pinyin}, ${card.gloss}: joined.${countSaid}`,
    );
    onJoin(card);
  };

  const tap = (side: Side, card: Card) => {
    if (joined.has(card.id)) {
      hear(card);
      return;
    }
    if (over) return;
    setWrong(undefined);
    setSaid("");
    if (!chosen || chosen.side === side) {
      setChosen(chosen?.card === card ? undefined : { side, card });
      return;
    }
    setChosen(undefined);
    const [word, meaning] =
      side === "word" ? [card, chosen.card] : [chosen.card, card];
    if (word === meaning) {
      join(word, "right");
      return;
    }
    onMiss(word);
    // A second wrong join of a word shows its pair.
    if (tried.has(word.id)) {
      join(word, "shown");
      return;
    }
    setTried(new Set([...tried, word.id]));
    setWrong({ word, meaning });
    setSaid("Not a pair");
  };

  const stateOf = (side: Side, card: Card): State => {
    const how = joined.get(card.id);
    if (how) return how;
    if (over) return "spare";
    if (wrong?.[side] === card) return "wrong";
    return chosen?.side === side && chosen.card === card ? "chosen" : undefined;
  };
  const column = (side: Side, name: string, cards: readonly Card[]) => (
    <div role="group" aria-label={name} className={styles.column}>
      {cards.map((card) => (
        <Tile
          key={card.id}
          side={side}
          card={card}
          state={stateOf(side, card)}
          pinyin={pinyin}
          onTap={(clicks) => {
            const choose = () => {
              setTouched(true);
              tap(side, card);
            };
            // Only on a board not yet touched may a tap be left over from
            // "Next".
            if (touched) choose();
            else once(choose)(clicks);
          }}
        />
      ))}
    </div>
  );

  return (
    <>
      <p role="status" className={styles.unseen}>
        {said}
      </p>
      <div className={notice.notice}>{toast}</div>
      <div className={styles.board}>
        {column("word", "Words", left)}
        {column("meaning", "Meanings", right)}
      </div>
      <div className={styles.foot}>
        {wrong && (
          <p
            className={styles.notPair}
            style={toneVariables(answerTone.wrong)}
            aria-hidden="true"
          >
            Not a pair
          </p>
        )}
        {over && <Button onClick={once(onNext)}>{nextLabel}</Button>}
      </div>
    </>
  );
}

interface Made {
  boards: readonly Board<Card>[];
  pool: readonly Card[];
}

function Round({
  level,
  cards,
  items,
  made,
  alikes,
  memory,
  onSave,
  onLeave,
  onEnd,
  onAgain,
}: {
  level: number;
  cards: readonly Card[];
  items: readonly ReviewItem[];
  made: Made;
  alikes: Alikes;
  memory: PairsMemory;
  onSave: (change: (memory: PairsMemory) => PairsMemory) => void;
  onLeave: () => void;
  // Makes the next round, so that its clips are fetched while this one's end
  // is read.
  onEnd: (memory: PairsMemory) => Made;
  onAgain: (next: Made) => void;
}) {
  const [boards, setBoards] = useState(made.boards);
  const [index, setIndex] = useState(0);
  const [count, setCount] = useState(0);
  const [missed, setMissed] = useState<readonly Card[]>([]);
  const [end, setEnd] = useState<{ line: string; next: Made }>();
  const words = made.boards.flatMap((board) => board.words);
  const total = words.length;
  // The board of the missed words comes after the round's own.
  const again = index >= made.boards.length;
  const board = boards[index];

  const finish = () => {
    const right = total - missed.length;
    onSave((kept) => pairsDone(kept, level, right, total));
    const after = pairsDone(memory, level, right, total);
    const played = new Set(words.map((word) => word.id));
    const unseen = made.pool.some(
      (word) => !after.seen[word.id] && !played.has(word.id),
    );
    const line = roundLine(
      pairsStep(memory, level),
      pairsStep(after, level),
      "words",
      unseen,
    );
    chime();
    setEnd({ line, next: onEnd(after) });
  };

  const next = () => {
    scrollTo(0, 0);
    if (index + 1 < boards.length) setIndex(index + 1);
    else if (!again && missed.length > 0) {
      const joined = words.filter((word) => !missed.includes(word));
      setBoards([...boards, retryBoard(missed, joined, made.pool, alikes)]);
      setIndex(index + 1);
    } else finish();
  };

  if (end)
    return (
      <RoundDone
        stamps={words}
        summary={
          <RoundMarks
            game="pairs"
            level={level}
            cards={cards}
            items={items}
            words={words}
            missed={new Set(missed.map((word) => word.id))}
          />
        }
        next={end.line}
        onAgain={() => {
          onAgain(end.next);
        }}
        onDone={onLeave}
      />
    );
  if (!board) return null;

  const { label } = byId(level);
  return (
    <>
      <ProgressHeader
        backLabel="Back to Games"
        onBack={onLeave}
        label={`PAIRS · ${label}${again ? " · AGAIN" : ""}`}
        current={count}
        total={total}
      />
      <ItemLabel key={`label ${String(index)}`} title="Pairs">
        {`Pairs, ${label}${again ? ", again" : ""}: board ${String(index + 1)}`}
      </ItemLabel>
      <Words
        key={index}
        board={board}
        // The exam of HSK 3 has no pinyin before an answer.
        pinyin={level < 3}
        nextLabel={index === 0 && boards.length > 1 ? "Next five" : "Next"}
        countSaid={
          again ? "" : ` ${String(count + 1)} of ${String(total)} joined.`
        }
        onMiss={(word) => {
          if (again || missed.includes(word)) return;
          setMissed([...missed, word]);
          answered(word, false);
          const at = Date.now();
          onSave((kept) => pairAnswered(kept, word.id, true, at));
        }}
        onJoin={(word) => {
          if (again) return;
          setCount((n) => n + 1);
          // A second wrong join shows the pair in the tap that missed it.
          if (missed.includes(word)) return;
          answered(word, true);
          const at = Date.now();
          onSave((kept) => pairAnswered(kept, word.id, false, at));
        }}
        onNext={next}
      />
    </>
  );
}

// Each round is made once, when its turn comes: what it stores does not change
// it.
function Session({
  level,
  cards,
  items,
  alikes,
  memory,
  onSave,
  onLeave,
}: {
  level: number;
  cards: readonly Card[];
  items: readonly ReviewItem[];
  alikes: Alikes;
  memory: PairsMemory;
  onSave: (change: (memory: PairsMemory) => PairsMemory) => void;
  onLeave: () => void;
}) {
  const make = (from: PairsMemory): Made => {
    const pool = gameWords(cards, level);
    const ranked = rankWords(pool, {
      level,
      history: from.seen,
      items,
    });
    const boards = pairBoards(ranked, pairsStep(from, level), alikes);
    void prefetchClips(
      boards.flatMap((board) => board.words.map((word) => word.audio.word)),
    );
    return { boards, pool };
  };
  const [round, setNext] = useRounds(() => make(memory));
  return (
    <Round
      key={round.n}
      level={level}
      cards={cards}
      items={items}
      made={round.value}
      alikes={alikes}
      memory={memory}
      onSave={onSave}
      onLeave={onLeave}
      onEnd={make}
      onAgain={setNext}
    />
  );
}

const loadPairs = async (): Promise<Alikes> => ({
  synonyms: await synonymGroups(),
  chars: lookalikeChars(groups.lookalikes),
});
export function Pairs() {
  return (
    <GameShell there={cardsThere} load={loadPairs}>
      {({ level, cards, data, items, kept, onSave, onLeave }) => (
        <Session
          level={level}
          cards={cards}
          items={items}
          alikes={data}
          memory={readPairs(kept)}
          onSave={(next) => {
            onSave(withPairs(next));
          }}
          onLeave={onLeave}
        />
      )}
    </GameShell>
  );
}
