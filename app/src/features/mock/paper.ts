// A mock form as the exam goes through it (docs/test-me.md §2, §6): what
// Listening plays in turn, and the pages of each later section.

import type { MockForm, TestItem } from "../../lib/content-types";
import { byId } from "../../lib/levels";

export type Work = "reading" | "writing";
export const MOCK_NAMES = { full: "Full mock", mini: "Mini mock" };

export const SECTION_NAMES = { reading: "Reading", writing: "Writing" };

interface ListenStep {
  item: TestItem;
  // Recordings, as paths of the content file.
  clip: string;
  question: string | undefined;
  plays: number;
  gapSec: number;
}

export interface Paper {
  form: MockForm;
  steps: ListenStep[];
  // In exam order. A page is one item, or the items on one passage.
  sections: { id: Work; minutes: number; pages: TestItem[][] }[];
  // Minutes of rest after Listening to copy answers to the sheet; 0 in a mini.
  transferMin: number;
}

function listening(form: MockForm, item: TestItem): ListenStep {
  const shared = form.stimuli.find(
    (one) => one.stimulusId === item.stimulusId,
  )?.audio;
  const audio = shared ?? item.audio;
  // With a recording of its own after a shared one: the spoken question.
  const own = shared ? item.audio : undefined;
  // A form without all its recordings is not shipped.
  if (!audio?.path || own?.path === null)
    throw new Error(`No recording for ${item.itemId}`);
  return {
    item,
    clip: audio.path,
    question: own?.path,
    plays: audio.playCount,
    gapSec: audio.pauseBetweenPlaysSec,
  };
}

// The items answered by a letter of a bank that several of them share.
export const isMatching = ({ type }: TestItem) =>
  type === "read_pic_match" ||
  type === "read_reply_match" ||
  type === "read_word_bank" ||
  type === "write_component";

// A matching item has a page to itself; the questions on one text share one.
const pages = (items: TestItem[]) =>
  items.reduce<TestItem[][]>((all, item) => {
    const last = all.at(-1);
    if (
      !isMatching(item) &&
      item.stimulusId &&
      last?.[0]?.stimulusId === item.stimulusId
    )
      last.push(item);
    else all.push([item]);
    return all;
  }, []);

// The items are taken in the file's order: the content validator guarantees it
// is the exam's. It also refuses, at HSK 1 to 3, two questions on one recording,
// which would be played once for each.
export function paperOf(form: MockForm): Paper {
  const { exam } = byId(form.level);
  const full = form.length === "full";
  const timed = (full ? exam.sections : exam.miniSections) ?? [];
  const of = (section: TestItem["section"]) =>
    form.items.filter((item) => item.section === section);
  const sections = (["reading", "writing"] as const).flatMap((id) => {
    const items = of(id);
    if (items.length === 0) return [];
    const minutes = timed.find((one) => one.id === items[0]?.part[0])?.minutes;
    if (!minutes) throw new Error(`No time for ${id} of ${form.formId}`);
    return [{ id, minutes, pages: pages(items) }];
  });
  return {
    form,
    steps: of("listening").map((item) => listening(form, item)),
    sections,
    transferMin: full ? exam.transferMin : 0,
  };
}

// Every recording and picture of the form, to have on the device before it
// starts (docs/test-me.md §10).
export function mediaOf({ stimuli, items }: MockForm) {
  const audio = [...stimuli, ...items].map((one) => one.audio?.path);
  const images = [
    ...stimuli.flatMap((one) => [
      ...(one.bank ?? []).map((entry) => entry.image),
      ...one.mediaAssets,
    ]),
    ...items.flatMap((item) => [
      item.prompt.image,
      ...item.options.map((option) => option.image),
    ]),
  ];
  const paths = (all: (string | null | undefined)[]) => [
    ...new Set(all.filter((path): path is string => Boolean(path))),
  ];
  return { audio: paths(audio), images: paths(images) };
}

// The paper to sit (docs/test-me.md §1).
export function nextForm(
  formIds: readonly string[],
  sat: readonly string[],
): string | undefined {
  const times = (id: string) => sat.filter((one) => one === id).length;
  return [...formIds].sort(
    (a, b) =>
      times(a) - times(b) || a.localeCompare(b, "en", { numeric: true }),
  )[0];
}
