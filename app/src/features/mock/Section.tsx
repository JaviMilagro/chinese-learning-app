// A page of Reading (docs/test-me.md §6): its items can be answered and changed
// in any order until the section's time is up. Nothing says right or wrong.

import { useEffect, useState } from "react";
import type { TestItem } from "../../lib/content-types";
import { useCountdown } from "../../lib/countdown";
import { byId } from "../../lib/levels";
import { Button } from "../../ui/Button";
import { CloseButton } from "../../ui/CloseButton";
import { ConfirmDialog } from "../../ui/ConfirmDialog";
import { useScreenHeading } from "../../ui/focus";
import { SectionTimer } from "../../ui/SectionTimer";
import { Sentence } from "../../ui/Sentence";
import { stimulusOf } from "./bank";
import { Choices } from "./Choices";
import { Match } from "./Match";
import styles from "./mock.module.css";
import type { Paper } from "./paper";
import {
  answer,
  catchUp,
  endSection,
  type Session,
  type Stage,
  turnTo,
} from "./session";

const WARNINGS = [300, 60];
const PARTS = ["一", "二", "三", "四"];
const ASKS: Partial<Record<TestItem["type"], string>> = {
  read_pic_match: "看句子，选图片",
  read_reply_match: "选回答",
  read_word_bank: "选词填空",
  read_star_mcq: "阅读，回答问题",
};

function Question({
  item,
  paper,
  chosen,
  onPick,
}: {
  item: TestItem;
  paper: Paper;
  chosen: string | undefined;
  onPick: (key: string) => void;
}) {
  const passage = stimulusOf(paper, item)?.passage;
  const { hanzi, tokensWithPinyin } = item.prompt;
  const pinyin = item.showPinyin === "all";
  return (
    <>
      <section className={styles.card}>
        <h2 className={styles.number}>第 {item.itemNumber} 题</h2>
        {passage && (
          <Sentence
            hanzi={passage.hanzi}
            tokens={passage.tokensWithPinyin}
            pinyin={pinyin}
          />
        )}
        {hanzi && (
          <Sentence hanzi={hanzi} tokens={tokensWithPinyin} pinyin={pinyin} />
        )}
      </section>
      <Choices
        label={`Answers to question ${String(item.itemNumber)}`}
        item={item}
        options={item.options}
        chosen={chosen}
        onPick={onPick}
      />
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
  const heading = useScreenHeading(`Reading, page ${String(stage.page + 1)}`);

  // A new page starts at its top, and is named.
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [stage.page, heading]);

  const { deadline } = stage;
  const left = useCountdown(deadline);
  // Also with more left than the section has: the clock was set back.
  const due = left === 0 || left > section.minutes * 60;
  useEffect(() => {
    if (due) change((now) => catchUp(paper, now, Date.now()));
  }, [due, paper, change]);

  const items = section.pages.flat();
  const blank = items.filter(
    (item) => session.answers[item.itemId] === undefined,
  ).length;
  const turn = (to: number) => {
    change((now) => turnTo(paper, now, to));
  };
  const pick = (item: TestItem, value: string | null) => {
    change((now) => answer(paper, now, item.itemId, value, Date.now()));
  };
  const part = PARTS[Number(first.part[1]) - 1] ?? "";
  const last = stage.page === section.pages.length - 1;

  return (
    <>
      <header className={styles.top}>
        <CloseButton
          label="Leave the mock"
          className={styles.exit}
          onClick={onExit}
        />
        <p className={styles.where}>
          <span>{byId(paper.form.level).label} ·</span>
          <span lang="zh-CN">阅读 第{part}部分</span>
        </p>
        <SectionTimer deadline={deadline} warnings={WARNINGS} />
      </header>
      <nav aria-label="Questions" className={styles.strip}>
        {section.pages.map((of, index) =>
          of.map((item) => (
            <button
              key={item.itemId}
              type="button"
              className={styles.jump}
              aria-current={index === stage.page ? "page" : undefined}
              aria-label={`Question ${String(item.itemNumber)}, part ${item.part.slice(1)}${session.answers[item.itemId] === undefined ? "" : ", answered"}`}
              data-answered={session.answers[item.itemId] !== undefined}
              onClick={() => {
                turn(index);
              }}
            >
              {item.itemNumber}
            </button>
          )),
        )}
      </nav>
      <h1 ref={heading} tabIndex={-1} lang="zh-CN" className={styles.ask}>
        {ASKS[first.type]}
      </h1>
      {first.type === "read_star_mcq" ? (
        page.map((item) => (
          <Question
            key={item.itemId}
            item={item}
            paper={paper}
            chosen={session.answers[item.itemId]}
            onPick={(key) => {
              pick(item, key);
            }}
          />
        ))
      ) : (
        <Match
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
          onClick={() => {
            turn(stage.page - 1);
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
          {last ? "Hand in Reading" : "Next"}
        </Button>
      </div>
      {handing && (
        <ConfirmDialog
          title="Hand in Reading?"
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
