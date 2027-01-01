// The rounds of Bubbles (docs/vocabulary.md 5.7).

import { expect, test, vi } from "vitest";
import groups from "../../../data/content/characters/groups.json";
import { gameWords, type WordItem } from "./games";
import {
  bubbleAnswered,
  bubbleClips,
  bubblePool,
  bubbleTargets,
  bubbleRound,
  bubblesDone,
  bubbleStep,
  question,
  readBubbles,
  type Alikeness,
  type BubbleWord,
} from "./gamesBubbles";
import {
  lookalikeChars,
  sameSound,
  soundAlike,
  syllableCount,
  toneOnly,
} from "./gamesSounds";
import {
  against,
  inTurn,
  NOW,
  rowsOfKinds,
  seeded,
  weighed,
  WORD_KINDS,
} from "./testing";
import { wordsOfLevel } from "./words";

const word = (
  w: string,
  pinyin: string,
  say: string | null = null,
): BubbleWord => ({
  id: w,
  level: 1,
  word: w,
  pinyin,
  say,
  audio: { word: `${w}.mp3` },
});
const alikeness: Alikeness = {
  chars: lookalikeChars([["大", "天"]]),
  pitched: new Set(["买", "卖"]),
};
const BUY = word("买", "mǎi");
const SELL = word("卖", "mài");
const UNLIKE = [
  word("书", "shū"),
  word("喝", "hē"),
  word("猫", "māo"),
  word("车", "chē"),
];
const words = (asked: { bubbles: readonly BubbleWord[] }) =>
  asked.bubbles.map((b) => b.word).sort();
const inOrder = () => 0.999;

test("step 1: three, none that sounds or looks like the word", () => {
  const asked = question(BUY, [SELL, ...UNLIKE], 1, alikeness, inOrder);
  expect(words(asked)).toEqual(["买", "书", "喝"].sort());
});

test("steps 2 and 3: one alike, and as many as there are", () => {
  const pool = [...UNLIKE, SELL];
  const two = question(BUY, pool, 2, alikeness, inOrder);
  expect(words(two)).toEqual(["买", "卖", "书", "喝"].sort());
  const three = question(
    BUY,
    [SELL, word("美", "měi"), ...UNLIKE],
    3,
    alikeness,
    inOrder,
  );
  expect(words(three)).toContain("卖");
  expect(three.bubbles).toHaveLength(4);
});

test("never two that sound the same, or are written alike", () => {
  const pool = [
    word("他", "tā"),
    word("她", "tā"),
    word("书", "shǔ"),
    ...UNLIKE,
  ];
  const asked = question(word("它", "tā"), pool, 1, alikeness, inOrder);
  expect(words(asked)).not.toContain("他");
  expect(asked.bubbles.filter((b) => b.word === "书")).toHaveLength(1);
});

test("a pair of tone only needs both clips to have passed the pitch check", () => {
  const unchecked = { ...alikeness, pitched: new Set(["买"]) };
  const asked = question(BUY, [SELL, ...UNLIKE], 2, unchecked, inOrder);
  expect(words(asked)).not.toContain("卖");
});

test("words of as many syllables fill up, and others where there are too few", () => {
  const tv = word("电视", "diànshì");
  const pool = [...UNLIKE, word("汽车", "qìchē"), word("朋友", "péngyou")];
  expect(words(question(tv, pool, 1, alikeness, inOrder))).toEqual(
    ["电视", "汽车", "朋友"].sort(),
  );
  expect(question(tv, UNLIKE, 1, alikeness, inOrder).bubbles).toHaveLength(3);
});

test("a word recorded inside a phrase, or not at all, is not played", () => {
  const silent = { ...word("长", "cháng"), audio: { word: null } };
  expect(bubblePool([BUY, word("长", "cháng", "长大"), silent])).toEqual([BUY]);
  expect(bubbleClips([{ target: BUY, bubbles: [BUY, silent] }])).toEqual([
    "买.mp3",
  ]);
});

test.each([1, 2, 3])(
  "at step %i the words asked are the next in the order, whatever is like them",
  (step) => {
    const plain = Array.from("书喝猫车山水火木金土人口手").map((w, i) =>
      word(
        w,
        [
          "ba",
          "de",
          "fo",
          "ge",
          "hu",
          "ka",
          "le",
          "mu",
          "nü",
          "pa",
          "ri",
          "se",
          "tu",
        ][i] ?? "",
      ),
    );
    const memory = readBubbles({
      bubbles: { levels: { 1: { step, good: 0 } }, seen: {}, still: false },
    });
    // In the order given: two that are alike, one first and one last, past the
    // ten. The last is not brought forward.
    const round = bubbleRound([BUY, ...plain, SELL], {
      level: 1,
      memory,
      items: [],
      missed: new Set(),
      alikeness,
      random: inOrder,
    });
    const targets = round.map((asked) => asked.target.word);
    expect([...targets].sort()).toEqual(
      words({ bubbles: [BUY, ...plain.slice(0, 9)] }),
    );
  },
);

test("two written alike never float together", () => {
  const pool = [word("长", "cháng"), { ...word("长", "zhǎng"), id: "长2" }];
  const asked = question(BUY, pool, 1, alikeness, inOrder);
  expect(words(asked)).toEqual(["买", "长"].sort());
});

test("two that differ in tones only are alike, in every syllable too", () => {
  const driver = word("司机", "sījī");
  const seasons = word("四季", "sìjì");
  const others = [word("米饭", "mǐfàn"), word("喜欢", "xǐhuan")];
  const both: Alikeness = {
    ...alikeness,
    pitched: new Set(["司机", "四季"]),
  };
  const pool = [seasons, ...others];
  expect(words(question(driver, pool, 1, both, inOrder))).not.toContain("四季");
  expect(words(question(driver, pool, 2, both, inOrder))).toContain("四季");
});

test("of two readings the first counts, and such a word is not asked", () => {
  const who = word("谁", "shéi/shuí");
  const asked = question(who, UNLIKE, 1, alikeness, inOrder);
  expect(asked.bubbles).toHaveLength(3);
  expect(syllableCount(who)).toBe(1);
  expect(bubbleTargets([who, ...UNLIKE], alikeness)).toEqual(UNLIKE);
});

test("a word no other is written as long as is not asked", () => {
  const sorry = word("不好意思", "bù hǎoyìsi");
  expect(bubbleTargets([sorry, ...UNLIKE], alikeness)).toEqual(UNLIKE);
});

test("those that fill up are written as long where there are enough", () => {
  const fun = word("好玩儿", "hǎowánr");
  const long = [word("面条儿", "miàntiáor"), word("电影院", "diànyǐngyuàn")];
  const short = [word("休息", "xiūxi"), word("女儿", "nǚ'ér")];
  const asked = question(fun, [...short, ...long], 1, alikeness, inOrder);
  expect(words(asked)).toEqual(words({ bubbles: [fun, ...long] }));
  // With one as long, one of another length makes up the number.
  const few = question(
    fun,
    [...short, ...long.slice(1)],
    1,
    alikeness,
    inOrder,
  );
  expect(few.bubbles).toHaveLength(3);
  expect(words(few)).toContain("电影院");
});

test("of those as long in writing, as many syllables come first", () => {
  const fun = word("好玩儿", "hǎowánr");
  const three = word("电影院", "diànyǐngyuàn");
  const two = [word("面条儿", "miàntiáor"), word("男孩儿", "nánháir")];
  const asked = question(fun, [three, ...two], 1, alikeness, inOrder);
  expect(words(asked)).toEqual(words({ bubbles: [fun, ...two] }));
});

test("with none as long in writing, as many syllables come first", () => {
  const fun = word("好玩儿", "hǎowánr");
  const one = [word("书", "shū"), word("喝", "hē")];
  const two = [word("休息", "xiūxi"), word("汽车", "qìchē")];
  const asked = question(fun, [...one, ...two], 1, alikeness, inOrder);
  expect(words(asked)).toEqual(words({ bubbles: [fun, ...two] }));
});

test("at step 3 one other at least is as long in writing", () => {
  const fun = word("好玩儿", "hǎowánr");
  const like = [word("好吃", "hǎochī"), word("好听", "hǎotīng")];
  like.push(word("好看", "hǎokàn"));
  const looks: Alikeness = {
    ...alikeness,
    chars: lookalikeChars([["玩", "吃", "听", "看"]]),
  };
  const three = word("电影院", "diànyǐngyuàn");
  const two = word("面条儿", "miàntiáor");
  const at = (step: 1 | 3, pool: BubbleWord[]) =>
    words(question(fun, pool, step, looks, inOrder));
  const kept = (last: BubbleWord) =>
    words({ bubbles: [fun, ...like.slice(0, 2), last] });
  // The last alike one gives its place, to one of as many syllables first.
  expect(at(3, [...like, three, two])).toEqual(kept(two));
  expect(at(3, [...like, three])).toEqual(kept(three));
  // With none as long anywhere, the three alike stay.
  expect(at(3, like)).toEqual(words({ bubbles: [fun, ...like] }));
  // Step 1 takes none alike, however long.
  expect(at(1, [word("好听儿", "hǎotīngr"), ...like])).not.toContain("好听儿");
});

// The words of HSK 1 to 3, and a seeded chance.
async function realWords() {
  const cards = (await Promise.all([1, 2, 3].map(wordsOfLevel))).flat();
  const pool = bubblePool(gameWords(cards, 3));
  const real: Alikeness = {
    chars: lookalikeChars(groups.lookalikes),
    pitched: new Set(),
  };
  let seed = 5;
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  return { pool, real, random };
}

test("over the real words, step 3 never leaves a length alone", async () => {
  const { pool, real, random } = await realWords();
  const alone = bubbleTargets(pool, real).filter((target) =>
    [1, 2, 3].some(() => {
      const { bubbles } = question(target, pool, 3, real, random);
      const length = Array.from(target.word).length;
      return !bubbles.some(
        (other) => other !== target && Array.from(other.word).length === length,
      );
    }),
  );
  expect(alone.map(({ word }) => word)).toEqual([]);
}, 30_000);

test("the first answer is kept, and the step per level", () => {
  const answered = bubbleAnswered(readBubbles(null), "买", false, "2026-03-10");
  expect(answered.seen).toEqual({ 买: { missed: false, on: "2026-03-10" } });
  const once = bubblesDone(answered, 2, 10, 10);
  const twice = bubblesDone(once, 2, 10, 10);
  expect([bubbleStep(once, 2), bubbleStep(twice, 2)]).toEqual([1, 2]);
});

test("over the real words, every question is as its step says", async () => {
  const { pool, real, random } = await realWords();
  for (const [i, target] of pool.entries()) {
    const step = ((i % 3) + 1) as 1 | 2 | 3;
    const { bubbles } = question(target, pool, step, real, random);
    expect(bubbles).toHaveLength(step === 1 ? 3 : 4);
    bubbles.forEach((a, j) => {
      bubbles.slice(j + 1).forEach((b) => {
        expect(a.word).not.toBe(b.word);
        expect(sameSound(a, b)).toBe(false);
        expect(toneOnly(a, b)).toBe(false);
      });
    });
    if (step === 1)
      expect(bubbles.some((b) => soundAlike(target, b))).toBe(false);
  }
});

// docs/srs.md, Which words a round takes, in the rounds.
async function hsk1Rounds() {
  const { real } = await realWords();
  const pool = bubblePool(gameWords(await wordsOfLevel(1), 1));
  return {
    ids: bubbleTargets(pool, real).map((card) => card.id),
    round: (items: WordItem[], random: () => number) =>
      bubbleRound(pool, {
        level: 1,
        memory: readBubbles(null),
        items,
        missed: new Set(),
        alikeness: real,
        random,
      }).map(({ target }) => target.id),
  };
}

test("the words of a round come by their weight", async () => {
  const { ids, round } = await hsk1Rounds();
  const kinds = inTurn(ids, WORD_KINDS);
  const items = rowsOfKinds(kinds);
  vi.setSystemTime(NOW);
  weighed(against(1_500, kinds, (random) => round(items, random)));
  vi.useRealTimers();
}, 30_000);

test("with every word mastered, a round is still ten words, none twice", async () => {
  const { ids, round } = await hsk1Rounds();
  const items = rowsOfKinds(new Map(ids.map((id) => [id, "mastered"])));
  const random = seeded(4);
  for (let i = 0; i < 20; i++)
    expect(new Set(round(items, random)).size).toBe(10);
});
