// The data functions of docs/contracts/app.md. Features call these and never
// Supabase itself.

import { useMemo, useSyncExternalStore } from "react";
import type { MockRequest, Routes } from "../lib/api-types";
import { selectable } from "../lib/levels";
import { findWord, type Card } from "../lib/words";
import {
  missedOn,
  NO_MEMORY,
  withMissed,
  type WordsMemory,
} from "../lib/known";
import { levelProgress } from "../lib/progress";
import {
  answerMiss,
  answerRight,
  localDate,
  markKnown,
  NEW_STATE,
  type MasteryGame,
} from "../lib/srs";
import { call } from "./api";
import {
  currentLearner,
  currentUserId,
  currentView,
  subscribeView,
} from "./learner";
import type { OpenTalk, Write } from "./outbox";
import {
  type WaitingMock,
  askedOf,
  levelOfItem,
  toResultRow,
  type QuizResult,
  type ResultRow,
  type TestResult,
} from "./results";
import {
  toSaveRow,
  toUpdateRow,
  type From,
  type Kind,
  type ReviewUpdate,
  type SavedKind,
  type QueuedFn,
  type SaveItem,
} from "./rows";

// The types a feature needs, so it imports from this file only.
export type {
  From,
  Kind,
  Profile,
  ReviewItem,
  ReviewUpdate,
  SaveItem,
} from "./rows";
export type { Missed, QuizResult, RetestItem, TestResult } from "./results";
export type { MockRequest, OpenTalk };

// The tab a kept mock is stamped with.
const tabOf = (session: unknown) =>
  (session as { tab?: unknown } | null | undefined)?.tab;

// `heldBy`: the id of a tab that has had the mock. It stores, or drops, only
// while the stored copy still carries that id: it may not have heard yet that
// another took it.
const saveExam = async (session: unknown, heldBy?: string) => {
  const learner = await currentLearner();
  const text = session === null ? null : JSON.stringify(session);
  if (heldBy === undefined) return learner.setExam(text);
  await learner.changeExam(
    (kept) =>
      kept !== undefined && tabOf(JSON.parse(kept)) === heldBy
        ? text
        : undefined,
    text !== null,
  );
};

// Takes the mock under way for a tab, if there is one, and says whether there
// was. Once this resolves `useExamSession` has what the device held, and the tab
// that had it writes no more.
export async function takeExam(tab: string): Promise<boolean> {
  const learner = await currentLearner();
  let taken = false;
  await learner.changeExam((kept) => {
    if (kept === undefined) return undefined;
    taken = true;
    return JSON.stringify({ ...(JSON.parse(kept) as object), tab });
  }, true);
  return taken;
}

// The learner's one mock under way, kept on this device alone, so that signing
// out wipes it (docs/contracts/app.md). It is plain JSON data. Undefined until
// read, null when there is none. The setter resolves once it is stored.
export function useExamSession() {
  const text = useView().exam;
  // The same object until another is stored.
  const session = useMemo(
    (): unknown => (typeof text === "string" ? JSON.parse(text) : text),
    [text],
  );
  return [session, saveExam] as const;
}

const saveTalkHelp = async (help: string) => {
  const learner = await currentLearner();
  await learner.setTalkHelp(help);
};

// The English help this learner picked for Talk To Me, kept on this device
// alone, so that signing out wipes it. Undefined until read, null when none was
// picked.
export function useTalkHelp() {
  return [useView().talkHelp, saveTalkHelp] as const;
}

const saveTalkPinyin = async (shown: "on" | "off") => {
  const learner = await currentLearner();
  await learner.setTalkPinyin(shown);
};

// Whether this learner shows pinyin in a talk, "on" or "off", kept like the
// English help.
export function useTalkPinyin() {
  return [useView().talkPinyin, saveTalkPinyin] as const;
}

const changeGames = async (change: (kept: unknown) => object) => {
  const learner = await currentLearner();
  await learner.changeGames(change);
};

// What the games remember of this learner, kept on this device alone, so that
// signing out wipes it. Undefined until read, null when nothing is. A change is
// given what is kept and returns what to keep.
export function useGames() {
  return [useView().games, changeGames] as const;
}

// When this device last finished each clip, and whether a question was missed,
// by clip id (docs/listening.md §4.4). Never sent; signing out wipes it.
export type FinishedClips = Readonly<
  Record<string, { at: string; missed: boolean }>
>;

const NONE_FINISHED: FinishedClips = {};

// Undefined until read.
export function useFinishedClips(): FinishedClips | undefined {
  const { heard } = useView();
  return heard === null ? NONE_FINISHED : (heard as FinishedClips | undefined);
}

export async function noteFinished(
  clipId: string,
  finished: { at: string; missed: boolean },
) {
  const learner = await currentLearner();
  await learner.changeHeard((kept) => ({
    ...(kept as FinishedClips | undefined),
    [clipId]: finished,
  }));
}

// The talks whose finish the server has not answered yet, kept on this device
// alone. `setTalk` keeps one as given, or takes it away with null.
export async function openTalks() {
  return (await currentLearner()).openTalks();
}

export async function setTalk(id: string, talk: OpenTalk | null) {
  await (await currentLearner()).setTalk(id, talk);
}

// One entry for each key, the last one given: a write must not name the same
// row twice.
const lastOfEach = <T>(items: T[], keyOf: (item: T) => string) => [
  ...new Map(items.map((item) => [keyOf(item), item])).values(),
];

async function queue(write: Write & { fn: QueuedFn }): Promise<void> {
  const learner = await currentLearner();
  await learner.add({ ...write, at: new Date().toISOString() });
}

const useView = () => useSyncExternalStore(subscribeView, currentView);

// Who is signed in, or null. The app tree is keyed by it (App.tsx).
export function useUserId() {
  return useSyncExternalStore(subscribeView, currentUserId);
}

// Undefined while unknown, null when the user has no profile yet.
export function useProfile() {
  return useView().profile;
}

// Undefined until the rows have been read once.
export function useReviewItems(kind: Kind) {
  const { items } = useView();
  return useMemo(
    () => items?.filter((item) => item.kind === kind),
    [items, kind],
  );
}

// docs/contracts/app.md, Levels: a level that cannot be picked is refused here,
// or it would show as current until the server refused it.
export async function setLevel(level: number): Promise<void> {
  // Refuses first when nobody is signed in.
  void currentLearner();
  const open = selectable(
    currentView().profile ?? { highestUnlockedLevel: null },
  );
  if (!open.some(({ id }) => id === level))
    throw new Error(`HSK level ${String(level)} cannot be picked`);
  await queue({ fn: "set_level", args: { p_level: level } });
}

export async function putReviews(items: ReviewUpdate[]): Promise<void> {
  if (items.length === 0) return;
  await queue({
    fn: "put_reviews",
    args: {
      p_items: lastOfEach(items, (i) => `${i.kind} ${i.itemKey}`).map(
        toUpdateRow,
      ),
    },
  });
}

// The words the learner plays are answered, and kept, one after another, so
// that each is worked out from what the one before left.
let turn: Promise<unknown> = Promise.resolve();
type Learner = Awaited<ReturnType<typeof currentLearner>>;
function inTurn(work: (learner: Learner) => Promise<void>): Promise<void> {
  // Theirs who is signed in as they answer.
  const owner = currentUserId();
  const learner = currentLearner();
  const done = turn.then(async () => {
    const opened = await learner;
    if (currentUserId() === owner) await work(opened);
  });
  turn = done.catch(() => undefined);
  return done;
}

const memoryOf = (kept: unknown) => (kept as WordsMemory | null) ?? NO_MEMORY;
const remember = (
  learner: Learner,
  change: (memory: WordsMemory) => WordsMemory,
) => learner.changeWords((kept) => change(memoryOf(kept)));

function wordRows() {
  const { items } = currentView();
  if (!items) throw new Error("the words are not read yet");
  return new Map(
    items.filter((i) => i.kind === "word").map((i) => [i.itemKey, i]),
  );
}

const record = (learner: Learner, updates: ReviewUpdate[]) =>
  learner.record({
    fn: "put_reviews",
    args: { p_items: updates.map(toUpdateRow) },
    at: new Date().toISOString(),
  });

// The first answer to a word in a round of Bubbles, Pairs or the Word quiz,
// stored as it is given under the local date of the answer (docs/srs.md, Right
// days). Not the `AGAIN` try, nor a bubble that floated away: neither counts.
export function answerWord(
  word: { id: string; level: number },
  right: boolean,
  game: MasteryGame,
): Promise<void> {
  const now = new Date();
  return inTurn(async (learner) => {
    const state = wordRows().get(word.id) ?? NEW_STATE;
    const date = localDate(now);
    if (right && missedOn(memoryOf(currentView().words), word.id, date)) return;
    const next = right ? answerRight(state, now, game) : answerMiss(state, now);
    if (next)
      await record(learner, [
        { ...next, kind: "word", itemKey: word.id, level: word.level },
      ]);
    // A miss on a new word leaves no row: the device remembers it.
    else if (!right)
      await remember(learner, (memory) => withMissed(memory, word.id, date));
  });
}

// Stores the screen of "Words I know" that waits, if one does.
async function storeScreen(learner: Learner) {
  const { pending } = memoryOf(currentView().words);
  if (!pending) return;
  const rows = wordRows();
  const marked = new Date(pending.at);
  const updates = pending.known.flatMap(({ id, rank }) => {
    const next = markKnown(rows.get(id) ?? NEW_STATE, rank, marked);
    if (!next) return [];
    const item = { kind: "word", itemKey: id, level: pending.level } as const;
    return [{ ...next, ...item }];
  });
  if (updates.length) await record(learner, updates);
  await remember(learner, (memory) => ({
    ...memory,
    asked: [...new Set([...memory.asked, ...pending.unknown])],
    pending: null,
  }));
}

// A screen of "Words I know", confirmed with its button: it is kept on the
// device, where undoKnown can take it back, and the one before it is stored.
export function confirmKnown(
  level: number,
  screen: readonly Card[],
  unknown: ReadonlySet<string>,
): Promise<void> {
  const at = new Date().toISOString();
  return inTurn(async (learner) => {
    await storeScreen(learner);
    await remember(learner, (memory) => ({
      ...memory,
      pending: {
        level,
        at,
        known: screen
          .filter((card) => !unknown.has(card.id))
          .map(({ id, rank }) => ({ id, rank })),
        unknown: screen.filter((c) => unknown.has(c.id)).map((c) => c.id),
      },
    }));
  });
}

// For when the learner leaves "Words I know", or comes back to the app.
export const storeKnown = () => inTurn(storeScreen);

export const undoKnown = () =>
  inTurn((learner) =>
    remember(learner, (memory) => ({ ...memory, pending: null })),
  );

// What the device keeps of the words. Undefined until read.
export function useWordsMemory(): WordsMemory | undefined {
  const { words } = useView();
  return words === undefined ? undefined : memoryOf(words);
}

// Whether to show the Ready card: 90 % of the level's words are mastered, it
// was not closed, and the level above is still locked. `cards` are those of the
// level and below.
export function useReady(level: number, cards: readonly Card[]): boolean {
  const items = useReviewItems("word");
  const memory = useWordsMemory();
  const highest = useProfile()?.highestUnlockedLevel ?? level;
  return (
    !!items &&
    !!memory &&
    highest <= level &&
    !memory.dismissed.includes(level) &&
    levelProgress(cards, level, items).ready
  );
}

export const dismissReady = (level: number) =>
  inTurn((learner) =>
    remember(learner, (memory) => ({
      ...memory,
      dismissed: [...new Set([...memory.dismissed, level])],
    })),
  );

async function save(
  kind: SavedKind,
  items: SaveItem[],
  from: From,
): Promise<void> {
  if (items.length === 0) return;
  await queue({
    fn: "save_items",
    args: {
      p_kind: kind,
      p_source: `saved_from_${from}`,
      p_items: lastOfEach(items, (i) => i.itemKey).map(toSaveRow),
    },
  });
}

export const saveWords = (words: SaveItem[], from: From) =>
  save("word", words, from);

export const saveCharacters = (chars: SaveItem[], from: From) =>
  save("character", chars, from);

// "Save to Vocabulary" for words a feedback suggests: each goes as its card, or
// with what there is to show where the app has none for it.
export async function saveSuggestedWords(
  words: { word: string; pinyin: string; level: number; meanings: string[] }[],
  from: From,
): Promise<void> {
  const items = await Promise.all(
    words.map(async ({ word, pinyin, level, meanings }) => {
      const itemKey = `${word}|${pinyin}`;
      return (await findWord(itemKey, level))
        ? { itemKey, level }
        : { itemKey, level, snapshot: { word, pinyin, meanings } };
    }),
  );
  await saveWords(items, from);
}

// The retest list, oldest first. Undefined until it has been read once.
export function useRetest() {
  return useView().retests;
}

// An item already on the list keeps its place. Throws for an id that does not
// say its level.
export async function addToRetest(itemIds: string[]): Promise<void> {
  if (itemIds.length === 0) return;
  await queue({
    fn: "add_retests",
    args: {
      p_items: [...new Set(itemIds)].map((id) => ({
        item_id: id,
        level: levelOfItem(id),
      })),
    },
  });
}

export async function clearRetest(itemId: string): Promise<void> {
  await queue({ fn: "clear_retest", args: { p_item_id: itemId } });
}

export async function saveQuizResult(result: QuizResult): Promise<void> {
  await queue({
    fn: "save_quiz_result",
    args: { p_result: toResultRow(result) },
  });
}

// The ids of the questions asked in the quizzes of a level, over those the
// device holds and those waiting to be sent, each once. Undefined until the
// results have been read once.
export function useAskedItems(level: number): string[] | undefined {
  const { results } = useView();
  return useMemo(() => results && askedOf(results, level), [results, level]);
}

// The newest result of that mode, at that level or at any. Undefined until the
// results have been read once, null when there is none.
export function useLatestResult(
  mode: TestResult["mode"],
  level?: number,
): TestResult | null | undefined {
  const { results } = useView();
  if (!results) return undefined;
  return (
    results.find(
      (r) => r.mode === mode && (level === undefined || r.level === level),
    ) ?? null
  );
}

// The server's two calls to a model can take this long together.
const MARK_LIMIT_MS = 100_000;

// Resolves once the mock is stored on the device and the hooks show it. The
// outbox sends it, and the server scores it.
export async function submitMock(request: MockRequest): Promise<void> {
  const learner = await currentLearner();
  await learner.addShown({
    fn: "submit_mock",
    args: { p_request: request },
    at: new Date().toISOString(),
  });
}

// "waiting" while it is still to be sent, null when there is no such mock,
// undefined until that is known.
export function useMockResult(
  id: string,
): TestResult | "waiting" | null | undefined {
  const { results, waitingMocks } = useView();
  if (!waitingMocks) return undefined;
  if (waitingMocks.some((mock) => mock.id === id)) return "waiting";
  if (!results) return undefined;
  return results.find((r) => r.mode === "mock" && r.id === id) ?? null;
}

// The mock with this id that the server refused for good, until the learner has
// dismissed the report of it.
export function useRefusedMock(id: string): MockRequest | undefined {
  const { refused } = useView();
  return refused
    .filter(({ fn }) => fn === "submit_mock")
    .map(({ args }) => args.p_request as MockRequest)
    .find((request) => request.id === id);
}

// Says where a marking is, as the server answers, and keeps the row once it is
// final: until then the device's own copy says the same.
async function keptMock(
  answer: () => Promise<Routes["POST /mock/results/{id}/mark"]["answer"]>,
) {
  const asked = currentUserId();
  const row = await answer();
  // Another has signed in since: it is not theirs to keep.
  if (row.status !== "final" || currentUserId() !== asked) return row.status;
  const learner = await currentLearner();
  // The columns a mock's row has none of (supabase/migrations).
  const mock: ResultRow = { ...row, skills: null, asked: null };
  await learner.keepMock(mock);
  return row.status;
}

// Asks for the marking. It is not queued: it resolves once a final row is
// stored, or with "marking" when another request is still marking it, and rejects
// with an ApiError, a NoAnswer when nothing came back.
export const markMock = (id: string) =>
  keptMock(() =>
    call("POST /mock/results/{id}/mark", { path: { id } }, MARK_LIMIT_MS),
  );

// Looks how a marking goes, and asks for none. As markMock resolves and rejects;
// `provider_unavailable` is also the answer when nothing is marking the result.
export const lookAtMarking = (id: string) =>
  keptMock(() => call("GET /mock/results/{id}/mark", { path: { id } }));

// Undefined until they have been read once.
export function useWritingSubmissions(resultId: string) {
  const { submissions } = useView();
  return useMemo(
    () =>
      submissions
        ?.filter((row) => row.test_result_id === resultId)
        .map((row) => ({
          itemId: row.item_id,
          answerText: row.answer_text,
          feedback: row.feedback,
        })),
    [submissions, resultId],
  );
}

// The newest mock still to be sent, of the level or of any level when none is
// given: it is newer than every result read (docs/contracts/app.md, A finished mock).
export function useWaitingMock(level?: number): WaitingMock | undefined {
  const { waitingMocks } = useView();
  return waitingMocks
    ?.filter((mock) => level === undefined || mock.level === level)
    .at(-1);
}

// The mock with this id while it is still to be sent: what its results screen
// calls it by.
export function useWaitingMockById(id: string): WaitingMock | undefined {
  const { waitingMocks } = useView();
  return waitingMocks?.find((mock) => mock.id === id);
}

// The paper of the mocks sat at a level, of the newest 100 the device holds and
// those still to be sent, oldest first: for choosing the next one. Undefined until the results have
// been read once.
export function useSatForms(level: number): string[] | undefined {
  const { results, waitingMocks } = useView();
  return useMemo(() => {
    if (!results || !waitingMocks) return undefined;
    const sat = results.filter((r) => r.mode === "mock" && r.level === level);
    const stored = new Set(sat.map((r) => r.id));
    return [
      ...sat.reverse().flatMap((r) => r.formId ?? []),
      ...waitingMocks
        .filter((mock) => mock.level === level && !stored.has(mock.id))
        .map((mock) => mock.formId),
    ];
  }, [results, waitingMocks, level]);
}
