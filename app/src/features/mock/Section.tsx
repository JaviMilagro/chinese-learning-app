// A page of Reading or Writing (docs/test-me.md §6): its items can be answered and changed
// in any order until the section's time is up. Nothing says right or wrong.

import { Fragment, useEffect, useRef, useState } from "react";
import type { TestItem } from "../../lib/content-types";
import { Button } from "../../ui/Button";
import { ConfirmDialog } from "../../ui/ConfirmDialog";
import { useScreenHeading } from "../../ui/focus";
import { SectionTimer } from "../../ui/SectionTimer";
import { Sentence } from "../../ui/Sentence";
import { stimulusOf } from "./bank";
import { Choices } from "./Choices";
import { ExamHeader } from "./ExamHeader";
import { Match } from "./Match";
import styles from "./mock.module.css";
import { isMatching, type Paper, SECTION_NAMES } from "./paper";
import {
  answer,
  answered,
  endSection,
  type Session,
  type Stage,
  turnTo,
} from "./session";
import { useDue } from "./useDue";
import { Compose, Draw, Pick } from "./Writing";

const WARNINGS = [300, 60];
const ASKS: Partial<Record<TestItem["type"], string>> = {
  read_pic_match: "看句子，选图片",
  read_reply_match: "选回答",
  read_word_bank: "选词填空",
  read_star_mcq: "阅读，回答问题",
  write_component: "选部件，补汉字",
  write_char_pinyin: "看拼音，写汉字",
  write_photo_sentence: "看图，用词造句",
};
// What is written by hand or typed is not shown in the strip, which would tell
// a wrongly drawn character from a right one.
const WRITTEN = new Set<TestItem["type"]>([
  "write_char_pinyin",
  "write_photo_sentence",
]);

// A text and the question or two on it.
function Passage({
  paper,
  items,
  answers,
  onPick,
}: {
  paper: Paper;
  items: TestItem[];
  answers: Session["answers"];
  onPick: (item: TestItem, key: string) => void;
}) {
  const [first] = items;
  if (!first) return null;
  const passage = stimulusOf(paper, first)?.passage;
  const pinyin = first.showPinyin === "all";
  return (
    <>
      {passage && (
        <section aria-label="Text" className={styles.card}>
          <Sentence
            hanzi={passage.hanzi}
            tokens={passage.tokensWithPinyin}
            pinyin={pinyin}
          />
        </section>
      )}
      {items.map((item) => (
        <Fragment key={item.itemId}>
          {item.prompt.hanzi && (
            <section className={styles.card}>
              {items.length > 1 && (
                <h2 className={styles.number}>第 {item.itemNumber} 题</h2>
              )}
              <Sentence
                hanzi={item.prompt.hanzi}
                tokens={item.prompt.tokensWithPinyin}
                pinyin={pinyin}
              />
            </section>
          )}
          <Choices
            label={`Answers to question ${String(item.itemNumber)}`}
            item={item}
            options={item.options}
            chosen={answers[item.itemId]}
            onPick={(key) => {
              onPick(item, key);
            }}
          />
        </Fragment>
      ))}
    </>
  );
}

export function Section({
  paper,
  session,
  stage,
  change,
  onExit,
}: {
  paper: Paper;
  session: Session;
  stage: Extract<Stage, { at: "work" }>;
  change: (to: (session: Session) => Session) => void;
  onExit: () => void;
}) {
  const section = paper.sections.find((one) => one.id === stage.section);
  const page = section?.pages[stage.page];
  const first = page?.[0];
  if (!section || !page || !first) throw new Error("No such page");
  const [handing, setHanding] = useState(false);
  const numbers = [...new Set([first, page.at(-1) ?? first])]
    .map((item) => item.itemNumber)
    .join("–");
  const heading = useScreenHeading(
    `${SECTION_NAMES[section.id]}, question ${numbers}`,
  );
  const strip = useRef<HTMLElement>(null);

  // A new page starts at its top, is named, and is in sight in the strip.
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
    const row = strip.current;
    const here = row?.querySelector<HTMLElement>("[aria-current]");
    if (row && here)
      row.scrollLeft =
        here.offsetLeft - (row.clientWidth - here.offsetWidth) / 2;
  }, [stage.page, heading]);

  const { deadline } = stage;
  useDue(paper, change, deadline, section.minutes * 60);

  const items = section.pages.flat();
  const blank = items.filter(
    (item) => !answered(session.answers[item.itemId]),
  ).length;
  const turn = (to: number) => {
    change((now) => turnTo(paper, now, to));
  };
  const pick = (item: TestItem, value: string | null, picked?: boolean) => {
    change((now) => answer(paper, now, item.itemId, value, Date.now(), picked));
  };
  const last = stage.page === section.pages.length - 1;

  return (
    <>
      <ExamHeader
        paper={paper}
        item={first}
        numbers={numbers}
        reached={first.itemNumber}
        onExit={onExit}
      >
        <SectionTimer deadline={deadline} warnings={WARNINGS} />
      </ExamHeader>
      <nav ref={strip} aria-label="Question numbers" className={styles.strip}>
        {section.pages.map((of, index) =>
          of.map((item) => (
            <button
              key={item.itemId}
              type="button"
              className={styles.jump}
              aria-current={index === stage.page ? "page" : undefined}
              aria-label={`Question ${String(item.itemNumber)}, part ${item.part.slice(1)}${answered(session.answers[item.itemId]) ? ", answered" : ""}`}
              data-answered={answered(session.answers[item.itemId])}
              onClick={() => {
                turn(index);
              }}
            >
              {item.itemNumber}
              {/* The letter picked, so that colour is not the only sign. */}
              <span aria-hidden="true">
                {!answered(session.answers[item.itemId])
                  ? "—"
                  : WRITTEN.has(item.type)
                    ? "✓"
                    : session.answers[item.itemId]}
              </span>
            </button>
          )),
        )}
      </nav>
      <h1 ref={heading} tabIndex={-1} lang="zh-CN" className={styles.ask}>
        第 {numbers} 题 · {ASKS[first.type]}
      </h1>
      {first.type === "write_char_pinyin" && session.delivery === "computer" ? (
        <Pick
          key={first.itemId}
          item={first}
          picked={session.answers[first.itemId]}
          onPick={(value) => {
            pick(first, value);
          }}
        />
      ) : first.type === "write_char_pinyin" ? (
        // Its own writing box for each item.
        <Draw
          key={first.itemId}
          item={first}
          drawn={session.answers[first.itemId]}
          picked={session.picked?.includes(first.itemId) ?? false}
          onPick={(value) => {
            pick(first, value, true);
          }}
          onDraw={(value) => {
            pick(first, value);
          }}
        />
      ) : first.type === "write_photo_sentence" ? (
        <Compose
          // What is typed is this item's alone.
          key={first.itemId}
          item={first}
          text={session.answers[first.itemId] ?? ""}
          onWrite={(value) => {
            pick(first, value);
          }}
        />
      ) : isMatching(first) ? (
        <Match
          // What was said of one question is not said of the next.
          key={first.itemId}
          paper={paper}
          item={first}
          answers={session.answers}
          onPick={(letter) => {
            pick(first, letter);
          }}
        />
      ) : (
        <Passage
          paper={paper}
          items={page}
          answers={session.answers}
          onPick={pick}
        />
      )}
      <div className={styles.foot}>
        <Button
          variant="neutral"
          disabled={stage.page === 0}
          onClick={(clicks) => {
            // Not the second tap of a double tap.
            if (clicks < 2) turn(stage.page - 1);
          }}
        >
          Previous
        </Button>
        <Button
          onClick={(clicks) => {
            if (clicks >= 2) return;
            if (last) setHanding(true);
            else turn(stage.page + 1);
          }}
        >
          {last ? `Hand in ${SECTION_NAMES[section.id]}` : "Next"}
        </Button>
      </div>
      {handing && (
        <ConfirmDialog
          title={`Hand in ${SECTION_NAMES[section.id]}?`}
          confirmLabel="Hand in"
          onCancel={() => {
            setHanding(false);
          }}
          onConfirm={() => {
            change((now) => endSection(paper, now, Date.now()));
          }}
        >
          <p>
            {blank === 0
              ? "You cannot come back to it."
              : `${String(blank)} without an answer. You cannot come back to it.`}
          </p>
        </ConfirmDialog>
      )}
    </>
  );
}
