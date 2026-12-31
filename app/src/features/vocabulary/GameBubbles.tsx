// The Bubbles game (docs/vocabulary.md 5.7): a word sounds, and its bubble is
// tapped before the bubbles float away.

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
} from "react";
import groups from "../../../../data/content/characters/groups.json";
import { answerWord, type ReviewItem } from "../../data/functions";
import { audioUrl, prefetchClips } from "../../lib/audio";
import { toneList } from "../../lib/gameFiles";
import { gameWords, roundLine } from "../../lib/games";
import {
  bubbleAnswered,
  bubbleClips,
  bubblePool,
  bubbleRound,
  bubblesDone,
  bubbleStep,
  bubbleTargets,
  PLAN,
  readBubbles,
  withBubbles,
  type Alikeness,
  type BubblesMemory,
  type BubbleStep,
  type Question,
} from "../../lib/gamesBubbles";
import { lookalikeChars, syllableCount } from "../../lib/gamesSounds";
import { clipsKept } from "../../lib/media";
import { once } from "../../lib/once";
import { answerTone, toneVariables } from "../../lib/theme";
import { shuffled } from "../../lib/shuffle";
import type { Card } from "../../lib/words";
import { AnswerCard, Verdict } from "../../ui/AnswerCard";
import { ICONS } from "../../ui/AudioButton";
import { Button } from "../../ui/Button";
import { useReducedMotion } from "../../ui/reducedMotion";
import {
  Clip,
  HearBoth,
  HeardDone,
  HeardRounds,
  NO_SOUNDS,
  useHeardRound,
  type Prepared,
} from "./gameParts";
import { cardsThere } from "./gameList";
import { GameShell, RoundHeader } from "./GameShell";
import shared from "./games.module.css";
import styles from "./gamesBubbles.module.css";
import { RoundMarks } from "./RoundMarks";
import { useInTurn } from "./useInTurn";

// With less room than this to rise, as on a phone on its side, they rest.
const LEAST_RISE = 40;
// How long the right bubble takes to pop before its card.
const POP_MS = 400;

// A card's recording: the pool has none without.
const clipOf = (card: Card) => card.audio.word ?? "";
const heardAs = (card: Card) => ({
  word: card.word,
  pinyin: card.pinyin,
  audio: clipOf(card),
});

const subscribeHidden = (changed: () => void) => {
  document.addEventListener("visibilitychange", changed);
  return () => {
    document.removeEventListener("visibilitychange", changed);
  };
};
const useHidden = () =>
  useSyncExternalStore(subscribeHidden, () => document.hidden);

function Row({
  right,
  card,
  failed,
}: {
  right: boolean;
  card: Card;
  failed: ReadonlySet<string>;
}) {
  return (
    <AnswerCard correct={right} className={shared.compared}>
      <div>
        <Verdict>{right ? "✓ It was" : "✕ You picked"}</Verdict>
        <div className={shared.heard}>
          <span lang="zh-CN" className={shared.zh}>
            {card.word}
          </span>
          <span className={shared.meaning}>
            <strong>{card.pinyin}</strong> {card.gloss}
          </span>
        </div>
      </div>
      <Clip word={heardAs(card)} failed={failed} />
    </AnswerCard>
  );
}

// The word alone, with its speaker: it was caught, or it floated away.
function Reveal({
  card,
  failed,
  children,
  className,
}: {
  card: Card;
  failed: ReadonlySet<string>;
  children: string;
  className: string | undefined;
}) {
  return (
    <section className={className}>
      <span className={shared.corner}>
        <Clip word={heardAs(card)} failed={failed} />
      </span>
      <h2>{children}</h2>
      <p lang="zh-CN" className={shared.zh}>
        {card.word}
      </p>
      <p className={shared.pinyin}>{card.pinyin}</p>
      <p className={shared.gloss}>{card.gloss}</p>
    </section>
  );
}

// How far the group has to rise: what is free in the pond.
function measureRise(group: HTMLElement, pond: HTMLElement) {
  const { paddingTop, paddingBottom } = getComputedStyle(pond);
  const padding =
    (parseFloat(paddingTop) || 0) + (parseFloat(paddingBottom) || 0);
  const room = pond.clientHeight - padding - group.offsetHeight;
  group.style.setProperty("--rise", `${String(room)}px`);
  group.toggleAttribute("data-low", room < LEAST_RISE);
}

type Motion = "still" | "wait" | "rise" | "leave";
type Outcome =
  // A right one is popped where the group was tapped.
  | { kind: "right"; motion: Motion }
  | { kind: "gone" }
  | { kind: "wrong"; picked: Card };

// One word, from its sound to what came of it.
function Item({
  target,
  bubbles,
  pinyin,
  seconds,
  again,
  still,
  onStill,
  onAnswer,
  onNext,
}: {
  target: Card;
  bubbles: readonly Card[];
  pinyin: boolean;
  seconds: number;
  again: boolean;
  still: boolean;
  onStill: (still: boolean) => void;
  // What came of the word: a bubble that floated away is neither.
  onAnswer: (outcome: "right" | "wrong" | "gone") => void;
  onNext: () => void;
}) {
  const { playAll, refused, playing, heard, ended, failed } = useInTurn();
  const [outcome, setOutcome] = useState<Outcome>();
  // Whether the card of a right answer has taken the bubbles' place.
  const [popped, setPopped] = useState(false);
  const [leaving, setLeaving] = useState(false);
  // Under the keyboard's focus they rest where they are.
  const [held, setHeld] = useState(false);
  const hidden = useHidden();
  const reduced = useReducedMotion();
  const answered = useRef(false);
  const pond = useRef<HTMLDivElement>(null);
  const group = useRef<HTMLDivElement>(null);
  const next = useRef<HTMLButtonElement>(null);

  const clip = audioUrl(clipOf(target));
  // Nothing is answered, and nothing moves, before the word has begun to sound.
  const sounded = heard.has(clip);
  const broke = failed.has(clip);
  const lost = !sounded && broke;
  const fixed = reduced || again;
  // They rise only once the word has sounded to its end: not when it was cut.
  const flying: Motion =
    fixed || still
      ? "still"
      : !ended.has(clip)
        ? "wait"
        : leaving
          ? "leave"
          : "rise";
  const motion = outcome?.kind === "right" ? outcome.motion : flying;
  const card =
    outcome && (outcome.kind !== "right" || popped) ? outcome : undefined;

  useEffect(() => {
    playAll([clip]);
  }, [playAll, clip]);
  // How far there is to rise, measured as the rise begins.
  useLayoutEffect(() => {
    if (motion !== "rise" || !group.current || !pond.current) return;
    measureRise(group.current, pond.current);
  }, [motion]);
  useEffect(() => {
    if (outcome?.kind !== "right") return;
    const wait = setTimeout(
      () => {
        setPopped(true);
      },
      reduced ? 0 : POP_MS,
    );
    return () => {
      clearTimeout(wait);
    };
  }, [outcome, reduced]);
  // What was tapped has gone: the way on takes its focus.
  const shown = card !== undefined;
  // A pond of another height, as on a turn of the phone, is measured again and
  // the group starts from its foot.
  useEffect(() => {
    const sky = pond.current;
    if (!sky || typeof ResizeObserver === "undefined") return;
    let height = sky.clientHeight;
    const sizes = new ResizeObserver(() => {
      const box = group.current;
      if (!box || answered.current || sky.clientHeight === height) return;
      height = sky.clientHeight;
      box.style.animation = "none";
      measureRise(box, sky);
      // Read, so that the animation is a new one when it is given back.
      box.getBoundingClientRect();
      box.style.animation = "";
      setLeaving(false);
    });
    sizes.observe(sky);
    return () => {
      sizes.disconnect();
    };
  }, [shown]);
  useEffect(() => {
    if (shown) next.current?.focus({ preventScroll: true });
  }, [shown]);

  // Hearing it again brings the bubbles back to the bottom.
  const hear = () => {
    setLeaving(false);
    playAll([clip]);
  };
  const pick = (picked: Card) => {
    if (answered.current) return;
    answered.current = true;
    const right = picked === target;
    // With the tap, so that the browser lets them sound.
    playAll(right ? [clip] : [audioUrl(clipOf(picked)), clip]);
    setOutcome(
      right ? { kind: "right", motion: flying } : { kind: "wrong", picked },
    );
    onAnswer(right ? "right" : "wrong");
  };
  const floated = () => {
    if (answered.current) return;
    answered.current = true;
    setOutcome({ kind: "gone" });
    onAnswer("gone");
  };

  const said = !outcome
    ? broke
      ? "The word could not be played"
      : ""
    : outcome.kind === "right"
      ? `Correct. ${target.pinyin}, ${target.gloss}`
      : outcome.kind === "wrong"
        ? `Not this one. You picked ${outcome.picked.gloss}, it was ${target.gloss}`
        : `It floated away. ${target.pinyin}, ${target.gloss}`;

  return (
    <>
      <p role="status" className={shared.unseen}>
        {said}
      </p>
      {!card && (
        <>
          <div className={styles.controls}>
            <button
              type="button"
              className={styles.speaker}
              data-ask={!sounded || undefined}
              aria-pressed={playing}
              onClick={hear}
            >
              <span>
                <svg aria-hidden="true" viewBox="0 0 24 24">
                  <path d={ICONS[broke ? "failed" : "speaker"]} />
                </svg>
              </span>
              {broke
                ? "Could not play. Tap to try again"
                : playing
                  ? "Playing…"
                  : refused || !sounded
                    ? "Tap to hear"
                    : "Hear again"}
            </button>
            {!fixed && (
              <div role="group" aria-label="Bubbles" className={styles.switch}>
                {[false, true].map((rests) => (
                  <button
                    key={String(rests)}
                    type="button"
                    aria-pressed={still === rests}
                    onClick={() => {
                      setLeaving(false);
                      onStill(rests);
                    }}
                  >
                    {rests ? "Still" : "Float"}
                  </button>
                ))}
              </div>
            )}
          </div>
          <div ref={pond} className={styles.pond}>
            <div
              ref={group}
              role="group"
              aria-label="Words"
              className={styles.group}
              data-motion={motion}
              data-paused={held || hidden || undefined}
              data-answered={outcome?.kind === "right" || undefined}
              style={{ "--time": `${String(seconds)}s` } as CSSProperties}
              onAnimationEnd={(event) => {
                // Not a bubble's own, such as its pop.
                if (event.target !== event.currentTarget) return;
                if (motion === "rise") setLeaving(true);
                else floated();
              }}
            >
              {bubbles.map((bubble) => (
                <div key={bubble.id}>
                  <button
                    type="button"
                    className={styles.bubble}
                    data-size={Math.min(4, Array.from(bubble.word).length)}
                    data-state={
                      outcome?.kind === "right"
                        ? bubble === target
                          ? "pop"
                          : "burst"
                        : undefined
                    }
                    style={
                      outcome?.kind === "right" && bubble === target
                        ? toneVariables(answerTone.correct)
                        : undefined
                    }
                    disabled={!sounded}
                    onFocus={(event) => {
                      if (event.target.matches(":focus-visible")) setHeld(true);
                    }}
                    onClick={(event) => {
                      once(() => {
                        pick(bubble);
                      })(event.detail);
                    }}
                  >
                    <span lang="zh-CN">{bubble.word}</span>
                    {pinyin && (
                      <small
                        aria-hidden="true"
                        data-long={syllableCount(bubble) > 2 || undefined}
                      >
                        {bubble.pinyin}
                      </small>
                    )}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
      {card?.kind === "right" && (
        <AnswerCard correct className={styles.caught}>
          <Reveal card={target} failed={failed} className={styles.reveal}>
            ✓ Correct
          </Reveal>
        </AnswerCard>
      )}
      {card?.kind === "gone" && (
        <>
          <Reveal
            card={target}
            failed={failed}
            className={`${String(shared.hit)} ${String(styles.gone)}`}
          >
            It floated away
          </Reveal>
          <Button
            variant="neutral"
            disabled={still}
            onClick={() => {
              onStill(true);
            }}
          >
            {still ? "Bubbles stay still now" : "Keep bubbles still"}
          </Button>
        </>
      )}
      {card?.kind === "wrong" && (
        <section className={shared.versus}>
          <Row right={false} card={card.picked} failed={failed} />
          <Row right card={target} failed={failed} />
          <HearBoth
            onClick={() => {
              playAll([audioUrl(clipOf(card.picked)), clip]);
            }}
          />
        </section>
      )}
      {card && refused && <p className={shared.note}>Tap a speaker to hear.</p>}
      {(card || lost) && (
        <div className={shared.foot}>
          <Button
            key={card ? "next" : "skip"}
            ref={next}
            onClick={once(onNext)}
          >
            {card ? "Next" : "Skip this word"}
          </Button>
        </div>
      )}
    </>
  );
}

// A round's words. With no connection, only those whose recording is on the
// device.
type Words = Awaited<ReturnType<typeof prepare>>;

async function prepare(
  cards: readonly Card[],
  level: number,
  memory: BubblesMemory,
  items: readonly ReviewItem[],
  alikeness: Alikeness,
) {
  const all = bubblePool(gameWords(cards, level));
  const kept = navigator.onLine ? null : await clipsKept(all.map(clipOf));
  const pool = kept ? all.filter((card) => kept.has(clipOf(card))) : all;
  const round = bubbleRound(pool, {
    level,
    memory,
    items,
    alikeness,
  });
  // With too few words on the device there is nothing to tell apart.
  const playable = round.filter((asked) => asked.bubbles.length > 1);
  void prefetchClips(bubbleClips(playable));
  const targets = bubbleTargets(pool, alikeness);
  return { words: playable, targets, step: bubbleStep(memory, level) };
}

type Asked = Question<Card>;

function Round({
  level,
  cards,
  items,
  words,
  targets,
  step,
  memory,
  onSave,
  onLeave,
  onEnd,
  onAgain,
}: {
  level: number;
  cards: readonly Card[];
  items: readonly ReviewItem[];
  words: readonly Asked[];
  // Every word that can be asked, to tell whether there are new ones left.
  targets: readonly Card[];
  step: BubbleStep;
  memory: BubblesMemory;
  onSave: (change: (memory: BubblesMemory) => BubblesMemory) => void;
  onLeave: () => void;
  // Makes the next round, so that its clips are fetched while this one's end
  // is read.
  onEnd: (memory: BubblesMemory) => Prepared<Words>;
  onAgain: (next: Prepared<Words>) => void;
}) {
  const round = useHeardRound<Asked, Prepared<Words>>(words);
  const { item, again, turn, misses, end, skipped } = round;
  // The missed word comes back among the same, in another order.
  const [bubbles, setBubbles] = useState(item?.bubbles ?? []);
  // Those whose wrong bubble was tapped at the first try.
  const [wrong, setWrong] = useState<ReadonlySet<string>>(new Set());

  // With no word answered there is no score, and nothing changes. With one
  // passed over, the step stays.
  const finish = (passed: ReadonlySet<string>) => {
    if (passed.size === words.length) return { line: NO_SOUNDS };
    const right = words.length - misses.length;
    const done = (from: BubblesMemory) =>
      passed.size === 0 ? bubblesDone(from, level, right, words.length) : from;
    onSave(done);
    const after = done(memory);
    const unseen = targets.some(
      (card) =>
        !after.seen[card.id] && !words.some(({ target }) => target === card),
    );
    const line = roundLine(
      bubbleStep(memory, level),
      bubbleStep(after, level),
      "sounds",
      unseen,
    );
    return { line, next: onEnd(after) };
  };

  if (end)
    return (
      <HeardDone
        words={words.map(({ target }) => target)}
        skipped={skipped}
        end={end}
        onAgain={onAgain}
        onLeave={onLeave}
        summary={(played) => (
          <RoundMarks
            game="bubbles"
            level={level}
            cards={cards}
            items={items}
            words={played}
            missed={wrong}
          />
        )}
      />
    );
  if (!item) return null;

  return (
    <>
      <RoundHeader
        title="Bubbles"
        item="word"
        level={level}
        again={again}
        count={round.count}
        total={words.length}
        turn={turn}
        onLeave={onLeave}
      />
      <Item
        key={turn}
        target={item.target}
        bubbles={bubbles}
        // The exam of HSK 3 has no pinyin before an answer.
        pinyin={level < 3}
        seconds={PLAN[step].seconds}
        again={again}
        still={memory.still}
        onStill={(still) => {
          onSave((from) => ({ ...from, still }));
        }}
        onAnswer={(outcome) => {
          round.heardAnswer();
          if (again) return;
          if (outcome !== "gone") {
            const right = outcome === "right";
            // Stored as it is given; a failure is said by the app.
            void answerWord(item.target, right, "bubbles").catch(
              () => undefined,
            );
            if (!right) setWrong(new Set([...wrong, item.target.id]));
          }
          // The game's own memory keeps both as it did: each comes back.
          const missed = outcome !== "right";
          const at = Date.now();
          onSave((from) => bubbleAnswered(from, item.target.id, missed, at));
          if (missed) round.miss({ item });
        }}
        onNext={() => {
          const passed = round.pass(item.target.id, again);
          const after = turn + 1;
          const coming =
            after < words.length
              ? words[after]?.bubbles
              : misses[after - words.length]?.item.bubbles;
          if (coming)
            setBubbles(
              after < words.length ? coming : shuffled(coming, Math.random),
            );
          round.advance(() => finish(passed));
        }}
      />
    </>
  );
}

// The words whose pitch was checked are those of the Tones game's list.
const loadBubbles = async (): Promise<Alikeness> => ({
  chars: lookalikeChars(groups.lookalikes),
  pitched: new Set((await toneList.load()).map((entry) => entry.wordId)),
});

export function Bubbles() {
  return (
    <GameShell there={cardsThere} load={loadBubbles}>
      {({ level, cards, data, items, kept, onSave, onLeave }) => (
        <HeardRounds
          title="Bubbles"
          memory={readBubbles(kept)}
          prepare={(from) => prepare(cards, level, from, items, data)}
          onLeave={onLeave}
        >
          {({ words, targets, step }, turns) => (
            <Round
              key={turns.n}
              level={level}
              cards={cards}
              items={items}
              words={words}
              targets={targets}
              step={step}
              memory={readBubbles(kept)}
              onSave={(next) => {
                onSave(withBubbles(next));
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
