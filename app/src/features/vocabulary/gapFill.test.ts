import { expect, test } from "vitest";
import type { ReviewItem } from "../../data/functions";
import { toneless } from "../../lib/pinyin";
import { NEW_STATE } from "../../lib/srs";
import { synonymGroups, wordsOfLevel, type Card } from "../../lib/words";
import { gapPinyin, makeBanks, swapGroups } from "./gapFill";

const cards = (await Promise.all([1, 2, 3].map(wordsOfLevel))).flat();
const groups = await synonymGroups();
const swaps = await swapGroups();
const card = (id: string) => {
  const found = cards.find((c) => c.id === id);
  if (!found) throw new Error(id);
  return found;
};

const letters = (text: string) =>
  toneless(text.toLowerCase()).replace(/[^a-zü]/g, "");

// HSK 1 and 2 are the levels whose gapped sentence shows pinyin.
test("every HSK 1 and 2 card's sentence loses exactly its word", () => {
  const wrong = cards
    .filter((c) => c.level <= 2)
    .filter((c) => {
      const { before, after } = gapPinyin(c);
      const whole = letters(c.example.pinyin);
      const [start, end] = [letters(before), letters(after)];
      const taken = whole.slice(start.length, whole.length - end.length);
      // 谁 is listed with both its readings.
      return !c.pinyin.split("/").map(letters).includes(taken);
    });
  expect(wrong.map((c) => c.id)).toEqual([]);
});

test.each([
  // A syllable that is also inside another word of the sentence.
  ["十|shí", "Wǒmen zuòle", "ge xiǎoshí de fēijī."],
  // A tone that changes in the sentence.
  ["一|yī", "Tā", "gè rén zhù."],
  // The word at each end.
  ["谁|shéi/shuí", "", "shì nǐ de lǎoshī?"],
])("the gap of %s", (id, before, after) => {
  expect(gapPinyin(card(id))).toEqual({ before, after });
});

const made = (pinyin: string, before: string, word: string): Card => ({
  ...card("谁|shéi/shuí"),
  word,
  example: { before, after: "。", pinyin, english: "" },
});

test("erhua is one syllable for two hanzi, and er is one for one", () => {
  expect(gapPinyin(made("Nǐ qù nǎr wánr?", "你去哪儿", "玩儿")).before).toBe(
    "Nǐ qù nǎr",
  );
  // èr keeps to 二: the 儿 after it has its own syllable.
  expect(gapPinyin(made("Wǒ de èr érzi.", "我的二", "儿子")).before).toBe(
    "Wǒ de èr",
  );
});

test("pinyin typed with separate tone marks still finds the gap", () => {
  const split = "Wǒ de shū.".normalize("NFD");
  expect(gapPinyin(made(split, "我的", "书")).before).toBe("Wǒ de");
});

test("pinyin that does not fit its sentence is refused", () => {
  expect(() => gapPinyin(made("Wǒ.", "我的", "书"))).toThrow("书");
  // One syllable too many, though the word's own place exists.
  expect(() => gapPinyin(made("Wǒ de shū a.", "我的", "书"))).toThrow("书");
});

const level1 = cards.filter((c) => c.level === 1);
const studied = (c: Card, at: string): ReviewItem => ({
  ...NEW_STATE,
  kind: "word",
  itemKey: c.id,
  level: c.level,
  source: "level",
  savedAt: null,
  savedAtLevel: null,
  snapshot: null,
  startedAt: at,
});

test("words go five to a bank of six, spares never asked", () => {
  const words = level1.slice(0, 7);
  const banks = makeBanks(words, 1, cards, [], []);
  expect(banks.map((b) => b.words)).toEqual([
    words.slice(0, 5),
    words.slice(5),
  ]);
  for (const { words: asked, options } of banks) {
    expect(new Set(options.map((c) => c.word)).size).toBe(6);
    expect(options).toEqual(expect.arrayContaining([...asked]));
    expect(options.every((c) => c.level === 1)).toBe(true);
  }
});

test("the spares are the words studied most recently", () => {
  const [word, older, newer, ...rest] = level1;
  const items = [older, newer, ...rest.slice(0, 4)].map((c, i) =>
    studied(c as Card, `2026-03-0${String(i === 1 ? 9 : i + 1)}T00:00:00Z`),
  );
  const [bank] = makeBanks([word as Card], 1, cards, items, []);
  expect(bank?.options).toContain(newer);
  expect(bank?.options).not.toContain(older);
});

test("no bank holds a word and its synonym, or a word twice", () => {
  const [a, b] = (groups.find((g) => g.length > 1) ?? []).map(card);
  const two = [card("站|zhàn"), card("站|zhàn@3")];
  for (const pair of [[a as Card, b as Card], two]) {
    const banks = makeBanks(pair, 3, cards, [], groups);
    expect(banks.map((bank) => bank.words)).toEqual(pair.map((c) => [c]));
  }
  // Nor as spares, over every HSK 1 word.
  for (const bank of makeBanks(level1, 1, cards, [], groups)) {
    for (const x of bank.options)
      for (const y of bank.options)
        expect(
          x !== y && groups.some((g) => g.includes(x.id) && g.includes(y.id)),
        ).toBe(false);
  }
});

test("a word asked twice is never twice in a bank", () => {
  const word = level1[0] as Card;
  const banks = makeBanks([word, word], 1, cards, [], []);
  expect(banks.map((bank) => bank.words)).toEqual([[word], [word]]);
});

test("the letters do not follow the order of the words asked", () => {
  const words = level1.slice(0, 5);
  let state = 7;
  const random = () => (state = (state * 48271) % 2147483647) / 2147483647;
  const [bank] = makeBanks(words, 1, cards, [], [], random);
  expect(bank?.options.slice(0, 5)).not.toEqual(words);
});

test("a spare's last answer counts, not only when it was started", () => {
  const [word, answered, ...rest] = level1;
  const items = [
    {
      ...studied(answered as Card, "2026-03-01T00:00:00Z"),
      lastReviewedAt: "2026-03-20T00:00:00Z",
    },
    ...rest.slice(0, 6).map((c) => studied(c, "2026-03-05T00:00:00Z")),
  ];
  const [bank] = makeBanks([word as Card], 1, cards, items, []);
  expect(bank?.options).toContain(answered);
});

// Pairs that both fit one of the two words' sentences.
const SWAPPABLE = [
  "我 你",
  "他 她",
  "这 那",
  "这个 那个",
  "这里 那里",
  "三 四",
  "两 几",
  "爸爸 妈妈",
  "哥哥 姐姐",
  "男 女",
  "今天 明天",
  "下午 晚上",
  "大 小",
  "多 少",
  "冷 热",
  "贵 便宜",
  "左 右",
  "上 下",
  "来 去",
  "不 也",
  "也 很",
  "饺子 米饭",
  "米饭 苹果",
  "南 北",
  "东 西",
  "夏天 冬天",
  "男生 女生",
  "叔叔 阿姨",
  "和 的",
  "我 朋友",
  "房间 衣服",
  "房间 书",
  "房间 车",
  "电影 菜",
  "电影 茶",
  "车 书",
  "车 衣服",
  "足球 咖啡",
  "足球 鱼",
  "护照 衬衫",
  "行李 衣服",
  "碗 衣服",
  "文化 菜",
  "服务 菜",
  "生活 工作",
  "汽车 人",
  "蛋糕 礼物",
  "会 喜欢",
  "会 爱",
  "去 喜欢",
  "上网 喜欢",
  "同意 让",
  "注意 锻炼",
  "一起 出去",
  "看病 医院",
  "成绩 外语",
  "成绩 字",
  "成绩 身体",
  "关系 身体",
  "关系 外语",
  "方法 网站",
  "方法 笔记",
  "句子 比赛",
  "句子 表演",
  "练习 努力",
  "回答 明白",
  "解决 明白",
  "影响 结束",
  "记得 信",
  "见 比赛",
  "站 唱",
  "站 拿",
  "现在 午饭",
  "哪儿 看病",
  "请问 女士",
  "对不起 女士",
  "啊 的",
  "站 口",
  "提高 变化",
  "学期 月",
  "外卖 司机",
  "放心 等",
  "放心 同意",
  "照相 唱",
  "照相 等",
  "变化 影响",
  "风 变化",
  "鞋 筷子",
  "碗 鞋",
  "看病 检查",
  "耳机 网站",
  "季节 节",
  "国家 晚会",
];

test.each(SWAPPABLE)("%s never stand in one bank", (pair) => {
  const both = pair.split(" ").map((word) => {
    const found = cards.find((c) => c.word === word);
    if (!found) throw new Error(word);
    return found;
  });
  const words = [...both, ...cards.slice(0, 40)];
  for (const bank of makeBanks(words, 3, cards, [], [...groups, ...swaps]))
    expect(both.every((c) => bank.options.includes(c))).toBe(false);
});

test("a word alone in its group is in no bank, asked or spare", () => {
  const [first, ...rest] = level1.slice(0, 20);
  const word = first as Card;
  const banks = makeBanks([word, ...rest], 1, cards, [], [[word.id]]);
  expect(banks.flatMap((bank) => bank.options)).not.toContain(word);
});

test("a word asked as a card is no spare, however lately studied", () => {
  const [word, spare] = level1;
  const items = [studied(spare as Card, "2026-03-20T00:00:00Z")];
  const alone = [[(spare as Card).id]];
  const [bank] = makeBanks([word as Card], 1, cards, items, alone);
  expect(bank?.options).toHaveLength(6);
  expect(bank?.options).not.toContain(spare);
});

test("a word printed again in its sentence is asked as a card", () => {
  const twice = card("越|yuè");
  expect(makeBanks([twice], 3, cards, [], [])).toEqual([]);
});

test("a word that finds no full bank is asked as a card", () => {
  const words = level1.slice(0, 5);
  expect(makeBanks(words, 1, words, [], [])).toEqual([]);
});
