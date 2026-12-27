// The missed questions of mocks, as a retest asks them (docs/test-me.md §5.4):
// each read from its paper, and turned into a question of the quiz's shape.

import { useCallback } from "react";
import type {
  MockForm,
  QuizFile,
  MockStimulus,
  TestItem,
} from "../../lib/content-types";
import { loadForm } from "../../lib/mocks";
import { useLoaded, type Loaded } from "../../ui/WhenRead";

type Option = TestItem["options"][number];

// What a matching question chooses from: the letters of its bank.
const optionsOf = (stimulus: MockStimulus | undefined): Option[] =>
  (stimulus?.bank ?? []).map((entry) => {
    const tokens = entry.tokensWithPinyin ?? [];
    const said = tokens.flatMap((token) => token.pinyin ?? []).join(" ");
    return {
      // A bank runs to F, past the letters of a question's own options.
      key: entry.letter as Option["key"],
      word: entry.word ?? tokens.map((token) => token.hanzi).join(""),
      pinyin: said || null,
      meaning: null,
      ...(entry.image
        ? { image: entry.image, alt: entry.alt ?? "Picture" }
        : {}),
    };
  });

// The one way a mock question becomes a question of the quiz: its answers are
// its own options or its bank's, and it has a stimulus of its own, with the
// recording it plays first. A spoken question after a shared recording stays on
// the question.
function asQuestion(form: MockForm, item: TestItem) {
  const found = form.stimuli.find((one) => one.stimulusId === item.stimulusId);
  const shared = found?.audio;
  const { audio, ...rest } = item;
  const question: TestItem = {
    ...rest,
    ...(shared && audio ? { audio } : {}),
    stimulusId: item.itemId,
    skill: item.section === "listening" ? "listening" : "reading",
    options: item.options.length > 0 ? item.options : optionsOf(found),
  };
  const stimulus: MockStimulus = {
    stimulusId: item.itemId,
    level: item.level,
    section: item.section,
    part: item.part,
    kind: found?.kind ?? "audio_sentence",
    audio: shared ?? audio ?? null,
    passage: found?.passage ?? null,
    bank: null,
    mediaAssets: [],
  };
  return { question, stimulus };
}

// The quiz's questions, and those of the named papers whose place is the retest
// list. A paper the app no longer has adds none.
async function withMocks(
  quiz: QuizFile,
  formIds: readonly string[],
): Promise<QuizFile> {
  const forms = await Promise.all(formIds.map((id) => loadForm(id)));
  const added = forms.flatMap((form) =>
    form
      ? form.items
          .filter((item) => item.review.destination === "retest")
          .map((item) => asQuestion(form, item))
      : [],
  );
  return {
    items: [...quiz.items, ...added.map((one) => one.question)],
    stimuli: [...quiz.stimuli, ...added.map((one) => one.stimulus)],
  };
}

// The papers that ids of mock questions name, "hsk3-full-1/L2/1": a quiz's own
// ids have no slash.
const papersOf = (ids: readonly string[]) =>
  [
    ...new Set(
      ids.flatMap((id) => (id.includes("/") ? [id.split("/")[0]] : [])),
    ),
  ]
    .sort()
    .join(",");

// The file to look the ids up in: the quiz's own at once when none is a mock's.
export function useWithMocks(
  quiz: QuizFile,
  ids: readonly string[],
): Loaded<QuizFile> {
  const papers = papersOf(ids);
  const load = useCallback(
    () => (papers ? withMocks(quiz, papers.split(",")) : Promise.resolve(quiz)),
    [quiz, papers],
  );
  const read = useLoaded(load);
  return papers ? read : quiz;
}
