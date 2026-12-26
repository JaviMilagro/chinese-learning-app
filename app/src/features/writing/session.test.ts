import { expect, test } from "vitest";
import type { ReviewItem } from "../../data/functions";
import { cards, cardsOf } from "./cards";
import { mistakes, pickSession, practiseAddress, upcoming } from "./session";

const now = new Date("2026-03-10T12:00:00Z");
const item = (itemKey: string, more: Partial<ReviewItem> = {}) =>
  ({
    itemKey,
    source: "level",
    startedAt: "2026-03-01T00:00:00Z",
    lastRating: "good",
    intervalDays: 2,
    ...more,
  }) as ReviewItem;
const due = (key: string, day: number, more: Partial<ReviewItem> = {}) =>
  item(key, {
    dueAt: `2026-03-${String(day).padStart(2, "0")}T00:00:00Z`,
    ...more,
  });
const saved = (key: string) =>
  item(key, {
    source: "saved_from_test",
    startedAt: null,
    lastRating: null,
    dueAt: null,
  });
const pick = (level: number, size: number, items: ReviewItem[] = []) =>
  pickSession(level, size, items, now).join("");
// Every character of the list of HSK 1 and 2, studied and not due.
const all2 = () => cardsOf(2).map((card) => due(card.char, 20));

// docs/writing.md §3: HSK 1 and 2 practise 100, HSK 3 250.
test("each level practises its lists, HSK 1 its own characters first", () => {
  expect(cardsOf(1)).toHaveLength(100);
  expect(cardsOf(2)).toHaveLength(100);
  expect(cardsOf(3)).toHaveLength(250);
  expect(cards).toHaveLength(250);
  const one = cardsOf(1).map((card) => card.firstLevel);
  expect(one.slice(0, 95)).toEqual(Array(95).fill(1));
  expect(one.slice(95)).toEqual(Array(5).fill(2));
});

test("a new learner gets the list from its start", () => {
  expect(pick(2, 5)).toBe("爱八爸百半");
  expect(pick(2, 10)).toHaveLength(10);
});

// docs/writing.md §5.3: most overdue first, up to 60% of the session.
test("overdue characters take up to 60% of a session, the oldest first", () => {
  const items = [due("边", 9), due("不", 3), due("茶", 5), due("打", 7)];
  expect(pick(2, 5, items)).toBe("不茶打爱八");
  expect(pick(2, 10, items)).toBe("不茶打边爱八爸百半大");
});

test("a new learner of HSK 3 gets HSK 3's own characters first", () => {
  expect(pick(3, 5)).toBe("安把般板办");
  expect(pick(3, 5, [due("安", 2)])).toBe("安把般板办");
});

// All of HSK 3 is studied, and nothing of the list below it.
test("the lower list's unseen ones when the level's own are used up", () => {
  const own = cardsOf(3).filter((card) => card.level === 3);
  const items = own.map((card) => due(card.char, 20));
  expect(pick(3, 5, items)).toBe("爱八爸百半");
});

test("then unseen ones, then the other overdue ones", () => {
  // All of HSK 2 is studied, so HSK 3 begins.
  expect(pick(3, 5, all2())).toBe("安把般板办");
  const unseen = all2().filter((i) => !["爱", "八"].includes(i.itemKey));
  const overdue = ["爸", "百", "半", "边", "不"].map((key, i) =>
    due(key, 2 + i),
  );
  const keys = new Set(overdue.map((i) => i.itemKey));
  const items = [...unseen.filter((i) => !keys.has(i.itemKey)), ...overdue];
  expect(pick(2, 5, items)).toBe("爸百半爱八");
  // 60% of 10 is 6: all five are overdue picks, and two unseen.
  expect(pick(2, 10, items).slice(0, 7)).toBe("爸百半边不爱八");
});

test("the rest of the overdue comes before what is only upcoming", () => {
  const items = all2().map((i) =>
    ["爱", "八", "爸", "百", "半"].includes(i.itemKey) ? due(i.itemKey, 9) : i,
  );
  expect(pick(2, 5, items)).toBe("爱八爸百半");
});

test("with nothing due or unseen, the soonest upcoming", () => {
  const items = all2().map((i) =>
    i.itemKey === "不" ? due("不", 12) : i.itemKey === "茶" ? due("茶", 11) : i,
  );
  expect(pick(2, 5, items).slice(0, 2)).toBe("茶不");
});

test("a saved character not yet rated is an unseen one", () => {
  expect(pick(2, 5, [saved("爱")])).toBe("爱八爸百半");
});

test("a lower level's due character is picked, a higher one's is not", () => {
  expect(pick(2, 5, [due("安", 2)])).toBe("爱八爸百半");
  expect(pick(3, 5, [due("爱", 2)])).toBe("爱安把般板");
});

// docs/srs.md: Again or Hard stays in the list; a saved character until rated.
test("mistakes are those rated Again or Hard, due or not, oldest first", () => {
  const items = [
    due("爱", 20, { lastRating: "hard" }),
    due("八", 2, { lastRating: "again" }),
    due("爸", 2, { lastRating: "good" }),
    due("百", 2, { lastRating: "easy" }),
  ];
  expect(mistakes(2, items, now)).toEqual(["八", "爱"]);
});

test("mistakes are of the level; a saved one shows at any level, first", () => {
  const items = [
    due("爱", 2, { lastRating: "again" }),
    // HSK 3.
    due("安", 3, { lastRating: "again" }),
    saved("把"),
  ];
  expect(mistakes(2, items, now)).toEqual(["把", "爱"]);
  expect(mistakes(3, items, now)).toEqual(["把", "爱", "安"]);
});

test("a character without a rating is a mistake only if a test saved it", () => {
  expect(mistakes(2, [due("爱", 20, { lastRating: null })], now)).toEqual([]);
  expect(mistakes(2, [saved("爱")], now)).toEqual(["爱"]);
});

test("a saved character leaves the list with its first good rating", () => {
  const rated = due("爱", 20, { source: "saved_from_test" });
  expect(mistakes(2, [rated], now)).toEqual([]);
});

test("what a test saved stays at any level until Good or Easy", () => {
  // 安 is of HSK 3.
  const rated = (lastRating: "again" | "hard" | "good" | "easy") =>
    due("安", 20, { source: "saved_from_test", lastRating });
  expect(mistakes(2, [rated("again")], now)).toEqual(["安"]);
  expect(mistakes(2, [rated("hard")], now)).toEqual(["安"]);
  expect(mistakes(2, [rated("good")], now)).toEqual([]);
  expect(mistakes(2, [rated("easy")], now)).toEqual([]);
});

test("Upcoming holds only the level's characters", () => {
  // 安 is of HSK 3.
  const items = [due("爱", 20), due("安", 20)];
  expect(upcoming(2, items, now)).toEqual(["爱"]);
  expect(upcoming(3, items, now)).toEqual(["爱", "安"]);
});

test("a character with no card cannot be written and is left out", () => {
  expect(mistakes(3, [saved("看")], now)).toEqual([]);
});

test("a session is its characters in the address", () => {
  expect(practiseAddress(["爱", "八"])).toBe(
    "/writing/practise?chars=%E7%88%B1%E5%85%AB",
  );
});
