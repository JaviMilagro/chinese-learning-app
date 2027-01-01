// The word quiz: a round of 10 words, four options each
// (docs/vocabulary.md 5.5). Each answer is stored as it is given.

import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import {
  answerWord,
  useGames,
  useProfile,
  useReviewItems,
  useWordsMemory,
  type ReviewItem,
} from "../../data/functions";
import { audioUrl, prefetchClips } from "../../lib/audio";
import { optionLetter } from "../../lib/format";
import { remembered, type Remembered } from "../../lib/games";
import { localDate } from "../../lib/srs";
import { byId } from "../../lib/levels";
import { statusTone, toneVariables } from "../../lib/theme";
import { synonymGroups, type Card } from "../../lib/words";
import { AnswerCard, Verdict } from "../../ui/AnswerCard";
import { AudioButton } from "../../ui/AudioButton";
import { Button } from "../../ui/Button";
import { useScreenHeading } from "../../ui/focus";
import { LevelBadge } from "../../ui/LevelBadge";
import { Loading } from "../../ui/Loading";
import { ProgressHeader } from "../../ui/ProgressHeader";
import { QuizOption } from "../../ui/QuizOption";
import { SectionBackground } from "../../ui/SectionBackground";
import { makeRound, type Question } from "./quizRound";
import styles from "./quiz.module.css";
import { marksOf } from "./Marks";
import { QuizResults } from "./QuizResults";
import shared from "../../ui/shared.module.css";
import { useLeave } from "../../ui/useLeave";
import { useLoaded, WhenRead } from "../../ui/WhenRead";
import { tapCounts } from "../../lib/once";
import { wordLength } from "./wordLength";
import { WithCards, WORDS_FAILED } from "./WithCards";

type Direction = "zh-en" | "en-zh";

const DIRECTIONS = [
  { id: "zh-en", label: "中文 → EN", name: "Chinese to English" },
  { id: "en-zh", label: "EN → 中文", name: "English to Chinese" },
] as const;

function Prompt({
  word,
  direction,
  pinyin,
  score,
}: {
  word: Card;
  direction: Direction;
  pinyin: boolean;
  // "3 / 4 right", once something is answered.
  score: string | null;
}) {
  const heading = useScreenHeading("Word quiz");
  const chinese = direction === "zh-en";
  return (
    <section className={styles.prompt}>
      <div className={styles.meta}>
        <LevelBadge level={word.level} />
        <span>
          {score ??
            (chinese ? "Pick the English meaning" : "Pick the Chinese word")}
        </span>
      </div>
      <h1
        ref={heading}
        tabIndex={-1}
        lang={chinese ? "zh-CN" : undefined}
        className={chinese ? styles.word : styles.gloss}
        data-length={wordLength(word.word)}
      >
        {chinese ? word.word : word.gloss}
      </h1>
      {chinese && pinyin && <p className={styles.pinyin}>{word.pinyin}</p>}
    </section>
  );
}

function Round({
  level,
  questions,
  items,
  start,
  onLeave,
  onAgain,
  onReview,
}: {
  level: number;
  questions: readonly Question[];
  items: readonly ReviewItem[];
  start: Direction;
  onLeave: () => void;
  onAgain: (direction: Direction) => void;
  onReview: (missed: readonly Card[]) => void;
}) {
  // The option picked for each question so far.
  const [picks, setPicks] = useState<readonly Card[]>([]);
  const [index, setIndex] = useState(0);
  const [direction, setDirection] = useState(start);
  // Takes over at the next question.
  const [next, setNext] = useState(start);
  const [pinyin, setPinyin] = useState(true);

  const total = questions.length;
  const label = `${byId(level).label} WORD QUIZ`;
  const header = (
    <ProgressHeader
      backLabel="Back to Vocabulary"
      onBack={onLeave}
      label={label}
      current={Math.min(index + 1, total)}
      total={total}
    />
  );
  const asked = questions.map((q) => q.word);
  const missed = asked.filter((word, i) => picks[i] && picks[i] !== word);
  const question = questions[index];
  // A miss makes a started word due; a new one stays new.
  const started = new Set(
    items.filter((item) => item.startedAt !== null).map((i) => i.itemKey),
  );
  const due = missed.filter((word) => started.has(word.id));
  if (!question)
    return (
      <>
        <div style={toneVariables(statusTone.mastered)}>{header}</div>
        <QuizResults
          total={total}
          missed={missed}
          due={due}
          words={marksOf(asked, items, new Set(missed.map((word) => word.id)))}
          onAgain={() => {
            onAgain(next);
          }}
          onDone={onLeave}
          onReview={() => {
            onReview(due);
          }}
        />
      </>
    );

  const { word, options } = question;
  const picked = picks[index];
  const last = index === total - 1;
  const score = picks.length - missed.length;
  const shownPinyin = pinyin || picked !== undefined;
  // On the last question a change is for the next round, so it is not shown
  // as chosen.
  const chosen = last ? direction : next;
  const nextLabel = DIRECTIONS.find((d) => d.id === next)?.label;
  const forward = (clicks: number) => {
    // The second click of a double tap would skip what comes next.
    if (!tapCounts(clicks)) return;
    if (!last) setDirection(next);
    setIndex(index + 1);
    scrollTo(0, 0);
  };

  return (
    <>
      {header}
      <div className={styles.controls}>
        <div role="group" aria-label="Quiz direction" className={styles.switch}>
          {DIRECTIONS.map(({ id, label, name }) => (
            <button
              key={id}
              type="button"
              className={shared.pressable}
              aria-label={name}
              aria-pressed={chosen === id}
              onClick={() => {
                setNext(id);
              }}
            >
              {label}
            </button>
          ))}
        </div>
        <button
          type="button"
          className={styles.toggle}
          aria-pressed={pinyin}
          onClick={() => {
            setPinyin(!pinyin);
          }}
        >
          Pinyin {pinyin ? "on" : "off"}
        </button>
      </div>
      <p role="status" className={styles.note}>
        {next !== direction &&
          (last
            ? `${String(nextLabel)} applies to your next round`
            : `Switches to ${String(nextLabel)} from next question`)}
      </p>
      <Prompt
        key={index}
        word={word}
        direction={direction}
        pinyin={shownPinyin}
        score={
          picks.length > 0
            ? `${String(score)} / ${String(picks.length)} right`
            : null
        }
      />
      <div role="group" aria-label="Answer choices" className={styles.options}>
        {options.map((option, i) => (
          <QuizOption
            key={`${String(index)} ${option.id}`}
            letter={optionLetter(i)}
            {...(direction === "zh-en"
              ? { text: option.gloss }
              : {
                  text: option.word,
                  chinese: true,
                  pinyin: shownPinyin ? option.pinyin : undefined,
                })}
            chosen={picked === option}
            mark={
              picked === undefined
                ? undefined
                : option === word
                  ? "correct"
                  : option === picked
                    ? "wrong"
                    : undefined
            }
            onPick={
              picked
                ? undefined
                : () => {
                    setPicks([...picks, option]);
                    // A failure to store it is said by the app.
                    void answerWord(word, option === word, "quiz").catch(
                      () => undefined,
                    );
                  }
            }
          />
        ))}
      </div>
      {picked && (
        <>
          <AnswerCard correct={picked === word} className={styles.answer}>
            <p>
              <Verdict>
                {picked === word ? "Correct" : "Correct answer"}
              </Verdict>
              <span lang="zh-CN">{word.word}</span>{" "}
              <strong>{word.pinyin}</strong> — {word.gloss}
            </p>
            {word.audio.word && (
              <AudioButton
                key={word.id}
                src={audioUrl(word.audio.word)}
                label={`${word.word} ${word.pinyin}`}
                small
              />
            )}
          </AnswerCard>
          <div className={styles.foot}>
            <Button onClick={forward}>
              {last
                ? `See results (${String(score)} / ${String(total)})`
                : "Next"}
            </Button>
          </div>
        </>
      )}
    </>
  );
}

// The round is made once, when the rows are read: what it stores does not
// change it.
function Chosen({
  level,
  cards,
  groups,
  items,
  device,
  ...round
}: {
  level: number;
  cards: readonly Card[];
  groups: readonly (readonly string[])[];
  items: readonly ReviewItem[];
  // What the device remembers of words.
  device: Remembered;
  start: Direction;
  onLeave: () => void;
  onAgain: (direction: Direction) => void;
  onReview: (missed: readonly Card[]) => void;
}) {
  const [{ questions }] = useState(() =>
    makeRound(cards, level, items, groups, device),
  );
  useEffect(() => {
    void prefetchClips(questions.map((q) => q.word.audio.word));
  }, [questions]);
  return <Round {...round} level={level} questions={questions} items={items} />;
}

export function Quiz() {
  const level = useProfile()?.hskLevel;
  const items = useReviewItems("word");
  const [kept] = useGames();
  const words = useWordsMemory();
  const groups = useLoaded(synonymGroups);
  const leave = useLeave("/vocabulary");
  const navigate = useNavigate();
  const { key } = useLocation();
  const [round, setRound] = useState<{ n: number; start: Direction }>({
    n: 0,
    start: "zh-en",
  });

  return (
    <SectionBackground section="vocabulary">
      {level && items && kept !== undefined && words !== undefined ? (
        <WithCards key={level} level={level}>
          {(cards) => (
            <WhenRead value={groups} failure={WORDS_FAILED}>
              {(groups) => (
                <Chosen
                  key={round.n}
                  level={level}
                  cards={cards}
                  groups={groups}
                  items={items}
                  device={remembered(kept, words, localDate(new Date()))}
                  start={round.start}
                  onLeave={leave}
                  onReview={(missed) => {
                    // In the quiz's place, so that Back does not start a new
                    // round, unless the app was opened on the quiz.
                    void navigate("/vocabulary/review", {
                      replace: key !== "default",
                      state: { first: missed.map((card) => card.id) },
                    });
                  }}
                  onAgain={(start) => {
                    setRound({ n: round.n + 1, start });
                    scrollTo(0, 0);
                  }}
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
