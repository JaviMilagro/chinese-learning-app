// Sentence practice: write one sentence about a picture with a given word, and
// compare it with a model. Nothing is stored: the address holds the session's
// tasks, the place in them and which were written.

import { useCallback, useEffect, useRef, useState } from "react";
import { Navigate, useSearchParams } from "react-router";
import { useProfile } from "../../data/functions";
import { countHanzi } from "../../lib/characters";
import type { WritingSentenceTask } from "../../lib/content-types";
import { plural } from "../../lib/format";
import { imageUrl } from "../../lib/media";
import { byId } from "../../lib/levels";
import { wordsOfLevel, type Card } from "../../lib/words";
import { Button } from "../../ui/Button";
import { Dock } from "../../ui/Dock";
import { useScreenHeading } from "../../ui/focus";
import { Loading } from "../../ui/Loading";
import { ProgressHeader } from "../../ui/ProgressHeader";
import { SectionBackground } from "../../ui/SectionBackground";
import tag from "../../ui/Tag.module.css";
import { useLeave } from "../../ui/useLeave";
import { useLoaded, WhenRead } from "../../ui/WhenRead";
import {
  isOptional,
  pickTasks,
  SESSION,
  tasksOf,
  usesWord,
} from "./sentenceTasks";
import styles from "./sentences.module.css";

function Heading() {
  const heading = useScreenHeading("Sentence practice");
  return (
    <h1 ref={heading} tabIndex={-1} className={styles.title}>
      Sentence practice
    </h1>
  );
}

function Picture({ image, alt }: { image: string; alt: string }) {
  const [failed, setFailed] = useState(false);
  return failed ? (
    <p className={styles.missing}>
      The picture could not be loaded. It shows: {alt}
    </p>
  ) : (
    <img
      className={styles.picture}
      src={imageUrl(image)}
      alt={alt}
      width={1024}
      height={768}
      onError={() => {
        setFailed(true);
      }}
    />
  );
}

function Check({ done, children }: { done: boolean; children: string }) {
  return (
    <li className={styles.check} data-done={done || undefined}>
      <span aria-hidden="true">{done ? "✓" : "○"}</span> {children}
      <span className={styles.unseen}>{done ? ": done" : ": not yet"}</span>
    </li>
  );
}

function Task({
  task,
  card,
  last,
  onCompare,
  onNext,
}: {
  task: WritingSentenceTask;
  // Of the given word.
  card: Card | undefined;
  last: boolean;
  onCompare: () => void;
  onNext: () => void;
}) {
  const [text, setText] = useState("");
  const [comparing, setComparing] = useState(false);
  // Compare was pressed with nothing written.
  const [asked, setAsked] = useState(false);
  const box = useRef<HTMLTextAreaElement>(null);
  const answer = useRef<HTMLHeadingElement>(null);
  // Whether the learner has been to the comparison: only then is the box
  // given the focus, not on arrival.
  const compared = useRef(false);
  useEffect(() => {
    if (comparing) {
      compared.current = true;
      answer.current?.focus();
    } else if (compared.current && box.current) {
      const end = box.current.value.length;
      box.current.setSelectionRange(end, end);
      box.current.focus();
    }
  }, [comparing]);
  const written = text.trim();
  // Below the exam's level.
  const pinyin = isOptional(task.level) ? card?.pinyin : undefined;
  const model = task.modelSentence;

  return (
    <>
      <section className={styles.card} aria-label="Task">
        <span className={tag.level}>
          {isOptional(task.level) ? "Practice" : "Sentence"}
        </span>
        <Picture image={task.image} alt={task.alt} />
        <p className={styles.prompt}>
          Write one sentence about the picture. Use this word:
        </p>
        <p className={styles.word}>
          {pinyin && <span className={styles.pinyin}>{pinyin}</span>}
          <span lang="zh-CN">{task.word}</span>
        </p>
      </section>
      {comparing ? (
        <section className={styles.card}>
          <h2 ref={answer} tabIndex={-1} className={styles.label}>
            Your sentence
          </h2>
          <p className={styles.sentence} lang="zh-CN">
            {written}
          </p>
          <h2 className={styles.label}>One way to say it</h2>
          <p className={styles.sentence}>
            <span lang="zh-CN">{model.hanzi}</span>
          </p>
          <p className={styles.note}>{model.pinyin}</p>
          <p className={styles.note}>{model.english}</p>
          <p className={styles.note}>
            Yours can be different and still right. The app does not check your
            grammar yet.
          </p>
        </section>
      ) : (
        <section className={styles.card}>
          <label className={styles.label} htmlFor="sentence">
            Your sentence
          </label>
          <textarea
            id="sentence"
            ref={box}
            className={styles.box}
            lang="zh-CN"
            rows={3}
            maxLength={200}
            value={text}
            onChange={(event) => {
              setText(event.target.value);
            }}
          />
        </section>
      )}
      {/* Put away while comparing, where nothing can be typed. */}
      {!comparing && (
        <ul className={styles.checks} aria-label="Checks">
          <Check
            done={usesWord(written, task.word, card?.pos === "verb")}
          >{`Uses ${task.word}`}</Check>
          <Check done={countHanzi(written) >= task.minHanzi}>
            {`At least ${String(task.minHanzi)} Chinese characters`}
          </Check>
        </ul>
      )}
      {!comparing && (
        <p
          className={`${String(styles.note)} ${String(styles.why)}`}
          role="status"
        >
          {asked && !written && "Write a sentence first"}
        </p>
      )}
      {comparing ? (
        // Pinned, as under a long list: the comparison is taller than a phone.
        <Dock long>
          <div className={styles.actions}>
            <Button
              variant="secondary"
              onClick={(clicks) => {
                // The second tap of a double tap lands on what took its place.
                if (clicks < 2) setComparing(false);
              }}
            >
              Edit my sentence
            </Button>
            <Button
              onClick={(clicks) => {
                if (clicks < 2) onNext();
              }}
            >
              {last ? "Finish" : "Next"}
            </Button>
          </div>
        </Dock>
      ) : (
        <div className={styles.actions}>
          <Button
            unavailable={!written}
            onClick={(clicks) => {
              if (clicks > 1) return;
              setAsked(!written);
              if (!written) return;
              setComparing(true);
              onCompare();
            }}
          >
            Compare with a model sentence
          </Button>
        </div>
      )}
    </>
  );
}

function Session({ level }: { level: number }) {
  const [params, setParams] = useSearchParams();
  const leave = useLeave("/writing");
  const load = useCallback(
    async () =>
      new Map((await wordsOfLevel(level)).map((card) => [card.id, card])),
    [level],
  );
  const cards = useLoaded(load);
  // The address can be typed: it is held to what a session can be.
  const ids = new Set(params.get("tasks")?.split(",") ?? []);
  const tasks = [...ids]
    .flatMap((id) => tasksOf(level).find((task) => task.id === id) ?? [])
    .slice(0, SESSION);
  const written = params.get("wrote")?.split(",") ?? [];
  const wrote = new Set(
    tasks.map((one) => one.id).filter((id) => written.includes(id)),
  );
  const place = Number(params.get("at"));
  const at =
    Number.isInteger(place) && place >= 0 && place <= tasks.length ? place : 0;
  const task = tasks[at];
  const images = tasks.map((one) => one.image).join();
  // Every picture of the session is asked for at once: once the worker controls
  // the page, they are then kept for a connection lost on the way.
  useEffect(() => {
    for (const image of images.split(",").filter(Boolean))
      new Image().src = imageUrl(image);
  }, [images]);

  const fresh = () => {
    const tasks = pickTasks(level).map((one) => one.id);
    setParams({ tasks: tasks.join(",") }, { replace: true });
  };
  // No session in the address, or one of another level: a new one.
  const none = tasks.length === 0;
  const [picked] = useState(() => pickTasks(level).map((one) => one.id));
  if (none)
    return <Navigate to={`?tasks=${picked.join(",")}`} replace={true} />;

  const keep = (name: string, value: string) => {
    setParams(
      (old) => {
        const next = new URLSearchParams(old);
        next.set(name, value);
        return next;
      },
      { replace: true },
    );
  };

  return (
    <>
      <ProgressHeader
        backLabel="Back to Writing"
        onBack={(clicks) => {
          // The second tap of a double tap would leave more than the session.
          if (clicks < 2) leave();
        }}
        label={`SENTENCES · ${byId(level).label}`}
        current={Math.min(at + 1, tasks.length)}
        total={tasks.length}
      />
      <Heading key={at} />
      {task ? (
        <WhenRead value={cards} failure="The words could not be loaded.">
          {(of) => (
            <Task
              key={task.id}
              task={task}
              card={of.get(task.wordId)}
              last={at === tasks.length - 1}
              onCompare={() => {
                keep("wrote", [...wrote.add(task.id)].join(","));
              }}
              onNext={() => {
                keep("at", String(at + 1));
                scrollTo(0, 0);
              }}
            />
          )}
        </WhenRead>
      ) : (
        <>
          <p className={styles.done}>
            You wrote {plural(wrote.size, "sentence")}.
          </p>
          <div className={styles.actions}>
            {/* The second tap of a double Finish lands here. */}
            <Button
              variant="secondary"
              onClick={(clicks) => {
                if (clicks < 2) fresh();
              }}
            >
              Practise again
            </Button>
            <Button
              onClick={(clicks) => {
                if (clicks < 2) leave();
              }}
            >
              Back to Writing
            </Button>
          </div>
        </>
      )}
    </>
  );
}

export function Sentences() {
  const level = useProfile()?.hskLevel;
  if (!level)
    return (
      <SectionBackground section="writing">
        <Loading />
      </SectionBackground>
    );
  if (tasksOf(level).length === 0) return <Navigate to="/writing" replace />;
  return (
    <SectionBackground section="writing">
      <Session key={level} level={level} />
    </SectionBackground>
  );
}
