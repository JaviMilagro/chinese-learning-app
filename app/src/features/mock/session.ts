// A running mock (docs/test-me.md §6): where the learner is, what they have
// answered and the deadlines. It is plain data, kept on the device, and every
// change is one of these functions; `now` is in ms since the epoch.

import { isMatching, type Paper, type Work } from "./paper";

// Seconds to answer after the last play.
export const ANSWER_SEC = 15;

export type Stage =
  // `heard`: full plays of this step. `closes`: when the answer window ends.
  | { at: "listening"; step: number; heard: number; closes: number | null }
  | { at: "work"; section: Work; page: number; deadline: number }
  // Between sections. `until` ends the transfer pause; without it the learner
  // says when to go on.
  // `timeUp`: the clock handed in the section before, not the learner.
  | { at: "break"; next: Work; until: number | null; timeUp?: true }
  | { at: "done"; timeUp?: true };

export interface Session {
  // The id of the result, so that sending it twice stores it once.
  resultId: string;
  formId: string;
  delivery: "paper" | "computer";
  // By item id. Absent is blank; "" is drawn with too many wrong strokes.
  answers: Readonly<Record<string, string>>;
  // The characters picked on paper, where the writing box could not load. Each
  // stays picked for the whole mock: a box would show the right one, drawn or
  // not (docs/test-me.md §10).
  picked?: readonly string[];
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

// Nothing but spaces is no answer. "" is kept only of a drawn character, which
// is one, wrongly drawn.
export const answered = (value: string | undefined): value is string =>
  value !== undefined && (value === "" || value.trim() !== "");

// `value` null takes the answer back, and so does "", which only a handwritten
// character keeps. An item that is not open is left alone.
export function answer(
  paper: Paper,
  session: Session,
  itemId: string,
  value: string | null,
  now: number,
  picked = false,
): Session {
  if (!open(paper, session, now).includes(itemId)) return session;
  const item = paper.form.items.find((one) => one.itemId === itemId);
  const drawn = item?.type === "write_char_pinyin";
  const kept = value !== null && (value !== "" || drawn);
  // In a matching part of Reading, and in Writing's component question, a
  // letter answers one question: it leaves the one that had it.
  const taken =
    kept && item && isMatching(item)
      ? paper.form.items
          .filter(
            (one) =>
              one.stimulusId === item.stimulusId &&
              session.answers[one.itemId] === value,
          )
          .map((one) => one.itemId)
      : [];
  const others = Object.fromEntries(
    Object.entries(session.answers).filter(
      ([id]) => id !== itemId && !taken.includes(id),
    ),
  );
  return {
    ...session,
    answers: kept ? { ...others, [itemId]: value } : others,
    ...(picked && kept
      ? { picked: [...new Set([...(session.picked ?? []), itemId])] }
      : {}),
  };
}

// A play was heard to its end; after the last one the answer window starts, and
// nothing told after that moves it.
export function heard(
  paper: Paper,
  session: Session,
  plays: number,
  now: number,
): Session {
  const { stage } = session;
  if (stage.at !== "listening" || stage.closes !== null) return session;
  const all = paper.steps[stage.step]?.plays ?? 0;
  if (plays <= stage.heard || plays > all) return session;
  const closes = plays === all ? now + ANSWER_SEC * 1000 : null;
  return { ...session, stage: { ...stage, heard: plays, closes } };
}

// The stage after Listening (null) or after a section.
function after(
  paper: Paper,
  delivery: Session["delivery"],
  ended: Work | null,
  now: number,
): Extract<Stage, { at: "break" | "done" }> {
  const index = paper.sections.findIndex((one) => one.id === ended);
  const next = paper.sections[index + 1];
  if (!next) return { at: "done" };
  const pause =
    ended === null && delivery === "paper" ? paper.transferMin * 60_000 : 0;
  return { at: "break", next: next.id, until: pause ? now + pause : null };
}

// Handed in, by the learner or by the clock.
export function endSection(
  paper: Paper,
  session: Session,
  now: number,
  timeUp = false,
): Session {
  const { stage, delivery } = session;
  if (stage.at !== "work") return session;
  const next = after(paper, delivery, stage.section, now);
  return { ...session, stage: timeUp ? { ...next, timeUp } : next };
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

// The answer window is over: the next item, or the end of Listening.
function nextStep(paper: Paper, session: Session, now: number): Session {
  const { stage, delivery } = session;
  if (stage.at !== "listening" || stage.closes === null || now < stage.closes)
    return session;
  const step = stage.step + 1;
  return {
    ...session,
    stage:
      step < paper.steps.length
        ? listen(step)
        : after(paper, delivery, null, now),
  };
}

// The device's clock is believed when it runs ahead. Set back, it would leave
// more time than there ever was: that is cut to the full length from now.
function capped(paper: Paper, session: Session, now: number): Session {
  const { stage } = session;
  const most = (end: number, seconds: number) =>
    Math.min(end, now + seconds * 1000);
  const cut = (to: Stage): Session => ({ ...session, stage: to });
  if (stage.at === "listening" && stage.closes !== null) {
    const closes = most(stage.closes, ANSWER_SEC);
    return closes === stage.closes ? session : cut({ ...stage, closes });
  }
  if (stage.at === "work") {
    const minutes = paper.sections.find(
      (one) => one.id === stage.section,
    )?.minutes;
    const deadline = most(stage.deadline, (minutes ?? 0) * 60);
    return deadline === stage.deadline ? session : cut({ ...stage, deadline });
  }
  if (stage.at === "break" && stage.until !== null) {
    const until = most(stage.until, paper.transferMin * 60);
    return until === stage.until ? session : cut({ ...stage, until });
  }
  return session;
}

// What a deadline that has passed does, whether the screen saw it pass or the
// app was closed. What follows starts now, not when the deadline passed: a
// section begins once the learner is back.
export function catchUp(paper: Paper, session: Session, now: number): Session {
  const { stage } = session;
  if (stage.at === "listening") {
    const next = nextStep(paper, session, now);
    if (next !== session) return next;
  }
  if (stage.at === "work" && now >= stage.deadline)
    return endSection(paper, session, now, true);
  if (stage.at === "break" && stage.until !== null && now >= stage.until)
    return startSection(paper, session, now);
  return capped(paper, session, now);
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
    answer: answered(session.answers[itemId]) ? session.answers[itemId] : null,
  })),
});

const isTime = (value: unknown) => Number.isFinite(value);

// A stage these functions could have made, for this paper.
function fits(paper: Paper, stage: Stage): boolean {
  if (stage.at === "done") return true;
  if (stage.at === "listening") {
    const plays = paper.steps[stage.step]?.plays;
    return (
      plays !== undefined &&
      Number.isInteger(stage.heard) &&
      stage.heard >= 0 &&
      stage.heard <= plays &&
      // The window is there exactly when every play has been heard.
      (stage.heard === plays ? isTime(stage.closes) : stage.closes === null)
    );
  }
  if (stage.at === "work") {
    const section = paper.sections.find((one) => one.id === stage.section);
    return section?.pages[stage.page] !== undefined && isTime(stage.deadline);
  }
  return (
    (stage.at as string) === "break" &&
    paper.sections.some((one) => one.id === stage.next) &&
    (stage.until === null || isTime(stage.until))
  );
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
  const { resultId, delivery, answers, stage, picked = [] } = session;
  if (
    !paper ||
    typeof resultId !== "string" ||
    (delivery !== "paper" && delivery !== "computer") ||
    Object.prototype.toString.call(answers) !== "[object Object]" ||
    !stage ||
    !Array.isArray(picked) ||
    !fits(paper, stage)
  )
    return null;
  const ids = new Set(paper.form.items.map((item) => item.itemId));
  const bad = Object.entries(answers ?? {}).some(
    ([id, value]) => !ids.has(id) || typeof value !== "string",
  );
  if (bad || !picked.every((id: string) => ids.has(id))) return null;
  return { paper, session: session as Session };
}
