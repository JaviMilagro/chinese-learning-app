// A running mock (docs/test-me.md §6): where the learner is, what they have
// answered and the deadlines. It is plain data, kept on the device, and every
// change is one of these functions; `now` is in ms since the epoch.

import type { Paper, Work } from "./paper";

// Seconds to answer after the last play.
export const ANSWER_SEC = 15;

export type Stage =
  // `heard`: full plays of this step. `closes`: when the answer window ends.
  | { at: "listening"; step: number; heard: number; closes: number | null }
  | { at: "work"; section: Work; page: number; deadline: number }
  // Between sections. `until` ends the transfer pause; without it the learner
  // says when to go on.
  | { at: "break"; next: Work; until: number | null }
  | { at: "done" };

export interface Session {
  // The id of the result, so that sending it twice stores it once.
  resultId: string;
  formId: string;
  delivery: "paper" | "computer";
  // By item id. Absent is blank; "" is drawn with too many wrong strokes.
  answers: Readonly<Record<string, string>>;
  stage: Stage;
}

const listen = (step: number): Stage => ({
  at: "listening",
  step,
  heard: 0,
  closes: null,
});

export const begin = (
  paper: Paper,
  resultId: string,
  delivery: Session["delivery"],
): Session => ({
  resultId,
  formId: paper.form.formId,
  delivery,
  answers: {},
  stage: listen(0),
});

// The items the learner may answer now.
function open(paper: Paper, { stage }: Session, now: number): string[] {
  if (stage.at === "listening") {
    // The answer locks when its window closes.
    if (stage.closes !== null && now >= stage.closes) return [];
    const step = paper.steps[stage.step];
    return step ? [step.item.itemId] : [];
  }
  if (stage.at !== "work" || now >= stage.deadline) return [];
  const section = paper.sections.find((one) => one.id === stage.section);
  return section?.pages.flat().map((item) => item.itemId) ?? [];
}

// `value` null takes the answer back. An item that is not open is left alone.
export function answer(
  paper: Paper,
  session: Session,
  itemId: string,
  value: string | null,
  now: number,
): Session {
  if (!open(paper, session, now).includes(itemId)) return session;
  const answers =
    value === null
      ? Object.fromEntries(
          Object.entries(session.answers).filter(([id]) => id !== itemId),
        )
      : { ...session.answers, [itemId]: value };
  return { ...session, answers };
}

// A play was heard to its end; after the last one the answer window starts.
export function heard(
  paper: Paper,
  session: Session,
  plays: number,
  now: number,
): Session {
  const { stage } = session;
  if (stage.at !== "listening" || plays <= stage.heard) return session;
  const all = paper.steps[stage.step]?.plays ?? 0;
  const closes = plays >= all ? now + ANSWER_SEC * 1000 : null;
  return { ...session, stage: { ...stage, heard: plays, closes } };
}

// The stage after Listening (null) or after a section.
function after(
  paper: Paper,
  delivery: Session["delivery"],
  ended: Work | null,
  now: number,
): Stage {
  const index = paper.sections.findIndex((one) => one.id === ended);
  const next = paper.sections[index + 1];
  if (!next) return { at: "done" };
  const pause =
    ended === null && delivery === "paper" ? paper.transferMin * 60_000 : 0;
  return { at: "break", next: next.id, until: pause ? now + pause : null };
}

// The answer window is over: the next item, or the end of Listening.
export function nextStep(paper: Paper, session: Session, now: number): Session {
  const { stage, delivery } = session;
  if (stage.at !== "listening") return session;
  const step = stage.step + 1;
  return {
    ...session,
    stage:
      step < paper.steps.length
        ? listen(step)
        : after(paper, delivery, null, now),
  };
}

// Handed in, by the learner or by the clock.
export function endSection(
  paper: Paper,
  session: Session,
  now: number,
): Session {
  const { stage, delivery } = session;
  if (stage.at !== "work") return session;
  return { ...session, stage: after(paper, delivery, stage.section, now) };
}

// The section's deadline is set here, once.
export function startSection(
  paper: Paper,
  session: Session,
  now: number,
): Session {
  const { stage } = session;
  if (stage.at !== "break") return session;
  const section = paper.sections.find((one) => one.id === stage.next);
  if (!section) return session;
  const deadline = now + section.minutes * 60_000;
  return {
    ...session,
    stage: { at: "work", section: section.id, page: 0, deadline },
  };
}

export function turnTo(paper: Paper, session: Session, page: number): Session {
  const { stage } = session;
  if (stage.at !== "work") return session;
  const count =
    paper.sections.find((one) => one.id === stage.section)?.pages.length ?? 0;
  if (!Number.isInteger(page) || page < 0 || page >= count) return session;
  return { ...session, stage: { ...stage, page } };
}

// What a deadline that has passed does, whether the screen saw it pass or the
// app was closed: the session as it is at `now`.
export function catchUp(paper: Paper, session: Session, now: number): Session {
  const { stage } = session;
  if (stage.at === "listening" && stage.closes !== null && now >= stage.closes)
    return nextStep(paper, session, now);
  if (stage.at === "work" && now >= stage.deadline)
    return endSection(paper, session, now);
  if (stage.at === "break" && stage.until !== null && now >= stage.until)
    return startSection(paper, session, now);
  return session;
}

// What POST /mock/results is sent: every item, null where left blank.
export const request = (paper: Paper, session: Session) => ({
  id: session.resultId,
  level: paper.form.level,
  length: paper.form.length,
  delivery: session.delivery,
  formId: session.formId,
  answers: paper.form.items.map(({ itemId }) => ({
    itemId,
    answer: session.answers[itemId] ?? null,
  })),
});

const isTime = (value: unknown) => Number.isFinite(value);

function fits(paper: Paper, stage: Stage): boolean {
  if (stage.at === "done") return true;
  if (stage.at === "listening")
    return (
      paper.steps[stage.step] !== undefined &&
      Number.isInteger(stage.heard) &&
      (stage.closes === null || isTime(stage.closes))
    );
  const id = stage.at === "work" ? stage.section : stage.next;
  const section = paper.sections.find((one) => one.id === id);
  if (!section) return false;
  return stage.at === "work"
    ? section.pages[stage.page] !== undefined && isTime(stage.deadline)
    : stage.until === null || isTime(stage.until);
}

// What was kept, if it is still a mock of a paper the app has: a new version
// may have changed or dropped the paper.
export function restore(
  kept: unknown,
  paperFor: (formId: string) => Paper | undefined,
): { paper: Paper; session: Session } | null {
  const session = kept as Partial<Session> | null;
  if (typeof session?.formId !== "string") return null;
  const paper = paperFor(session.formId);
  const { resultId, delivery, answers, stage } = session;
  if (
    !paper ||
    typeof resultId !== "string" ||
    (delivery !== "paper" && delivery !== "computer") ||
    Object.prototype.toString.call(answers) !== "[object Object]" ||
    !stage ||
    !fits(paper, stage)
  )
    return null;
  const ids = new Set(paper.form.items.map((item) => item.itemId));
  const bad = Object.entries(answers ?? {}).some(
    ([id, value]) => !ids.has(id) || typeof value !== "string",
  );
  if (bad) return null;
  return { paper, session: session as Session };
}
