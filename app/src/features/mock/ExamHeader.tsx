// The head of a question screen: the way out, where the learner is in the exam
// and, in a section with one, the clock.

import type { ReactNode } from "react";
import type { TestItem } from "../../lib/content-types";
import { byId } from "../../lib/levels";
import { CloseButton } from "../../ui/CloseButton";
import styles from "./mock.module.css";
import type { Paper } from "./paper";

const PARTS = ["一", "二", "三", "四"];
const NAMES: Partial<Record<TestItem["section"], string>> = {
  listening: "听力",
  reading: "阅读",
  writing: "书写",
};

export function ExamHeader({
  paper,
  item,
  // The number, or numbers, of what is on screen, out of all of the exam.
  numbers,
  reached,
  onExit,
  children,
}: {
  paper: Paper;
  item: TestItem;
  numbers: string;
  reached: number;
  onExit: () => void;
  children?: ReactNode;
}) {
  const total = paper.form.items.length;
  const part = PARTS[Number(item.part[1]) - 1] ?? "";
  return (
    <header className={styles.top}>
      <CloseButton
        label="Leave the mock"
        className={styles.exit}
        onClick={onExit}
      />
      <div className={styles.where}>
        <p>
          <span>
            {byId(paper.form.level).label} ·{" "}
            <span lang="zh-CN">
              {NAMES[item.section]} 第{part}部分
            </span>
          </span>
          <span lang="zh-CN">
            第 {numbers} / {total} 题
          </span>
        </p>
        <progress
          aria-label="Questions"
          className={styles.bar}
          value={reached}
          max={total}
        />
      </div>
      {children}
    </header>
  );
}
