// The score report of a mock in a browser (docs/test-me.md §7, §10), with the
// stand-ins for the project and the server.

import { expect, test, type Page } from "@playwright/test";
import { boxes } from "./boxes";
import { fits } from "./fits";
import { signedIn } from "./learner";
import { asleep, saysWaking, WAKING } from "./sleeping";
import { restsAboveDock } from "./tabbing";
import { doubleText } from "./text";

const ID = "00000000-0000-4000-8000-00000000000a";
const ADDRESS = `/test/mock/results/${ID}`;

const marking = {
  id: ID,
  mode: "mock",
  level: 3,
  status: "marking",
  created_at: "2026-03-01T10:00:00+00:00",
  total_items: 70,
  correct_items: 48,
  missed: [],
  skills: null,
  asked: null,
  length: "full",
  delivery: "paper",
  form_id: "hsk3-full-1",
  sections: [
    { id: "L", score: 80 },
    { id: "R", score: 77 },
  ],
  parts: [
    { id: "L1", correct: 8, items: 10 },
    { id: "L2", correct: 8, items: 10 },
    { id: "L3", correct: 8, items: 10 },
    { id: "R1", correct: 8, items: 10 },
    { id: "R2", correct: 7, items: 10 },
    { id: "R3", correct: 8, items: 10 },
    { id: "W1", correct: 3, items: 5 },
  ],
  total: null,
  passed: null,
  band: null,
};
const final = {
  ...marking,
  status: "final",
  sections: [...marking.sections, { id: "W", score: 66 }],
  total: 223,
  passed: true,
};

// The learner has the one result, and the server marks it, or fails to.
async function stored(page: Page, row: object) {
  await signedIn(page.context());
  await page.route("https://supabase.test/**/test_results**", (route) =>
    route.fulfill({
      json: route.request().url().includes("mock") ? [row] : [],
    }),
  );
  await page.route("https://api.test/**", (route) =>
    route.request().url().endsWith("/health")
      ? route.fallback()
      : route.fulfill({
          status: 503,
          json: { error: { code: "provider_unavailable", message: "no" } },
        }),
  );
}

// The narrowest phone, and text twice its size.
async function fitsSmallAndLarge(page: Page) {
  await page.setViewportSize({ width: 320, height: 700 });
  await fits(page);
  await page.addStyleTag({ content: "html { font-size: 200% }" });
  await fits(page);
}

test("a passed full mock shows the estimate and the open level", async ({
  page,
}) => {
  await stored(page, final);
  await page.goto(ADDRESS);
  await expect(page.getByText("223 / 300", { exact: true })).toBeVisible();
  await expect(
    page.getByText("Your pass is kept. HSK 4 opens when its lessons arrive."),
  ).toBeVisible();
  await page.getByRole("button", { name: "Part breakdown" }).click();
  await expect(page.getByText("Listening · talks")).toBeVisible();
  await page.screenshot({
    path: "test-results/mock-passed.png",
    fullPage: true,
  });
  await fitsSmallAndLarge(page);
});

test("a marking that fails can be asked for again", async ({ page }) => {
  await stored(page, marking);
  await page.clock.install();
  await page.goto(ADDRESS);
  const failed = page.getByText(
    "Writing could not be marked yet. Your total and result appear once it is marked.",
  );
  // The server says it twice, 5 s apart.
  await expect(async () => {
    await page.clock.runFor(5_000);
    await expect(failed).toBeVisible({ timeout: 100 });
  }).toPass();
  const again = page.getByRole("button", { name: "Try again" });
  await expect(again).toBeVisible();
  // The line above the card, which says the same, is read out and not seen.
  await expect(page.getByRole("status")).toHaveCSS("opacity", "0");
  // While it is asked for again the card stands where it stood, and the focus
  // then goes to what can be seen in it.
  const card = () => boxes(page.locator("section"));
  const before = await card();
  await again.press("Enter");
  await expect(again).toBeHidden();
  expect((await card())[0]?.y).toBe(before[0]?.y);
  await expect(async () => {
    await page.clock.runFor(5_000);
    await expect(failed).toBeFocused({ timeout: 100 });
  }).toPass();
  await page.screenshot({
    path: "test-results/mock-not-marked.png",
    fullPage: true,
  });
  await fitsSmallAndLarge(page);
  await page.getByRole("button", { name: "Done" }).click();
  await expect(page).toHaveURL(/\/test\?tab=mock$/);
});

test("what was missed is listed from the paper, and Done leads back", async ({
  page,
}) => {
  // Two questions of the made-up paper the server has.
  await stored(page, {
    ...final,
    level: 2,
    form_id: "hsk2-full-1",
    missed: [
      { itemId: "hsk2-full-1/L1/1", answer: "B" },
      { itemId: "hsk2-full-1/L2/1", answer: null },
    ],
  });
  // The retest list keeps what it is sent, as the project does.
  const retests: object[] = [];
  await page.route("https://supabase.test/**/retest_items**", async (route) => {
    const request = route.request();
    if (request.method() !== "POST") {
      await route.fulfill({ json: retests });
      return;
    }
    const rows = [request.postDataJSON() as object | object[]]
      .flat()
      .map((row) => ({ added_at: new Date().toISOString(), ...row }));
    retests.push(...rows);
    await route.fulfill({ status: 201, json: rows });
  });
  await page.goto(ADDRESS);
  await page.getByRole("button", { name: "Items missed · 2" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Missed items",
  );
  await expect(page.getByRole("listitem")).toHaveCount(2);
  await expect(page.getByRole("heading", { level: 2 })).toHaveText(
    "Listening · 2 missed",
  );
  // A picture question opens to all three pictures in a row, and its closed
  // row's picture goes, so that none shows twice.
  const pictured = page.getByRole("button", { name: /Question 1 / });
  const row = page.getByRole("listitem").filter({ has: pictured });
  // Closed, its picture is small, at the right by the chevron, and the words
  // over it are a screen reader's only.
  await expect(pictured).toHaveAccessibleName(/Right answer:/);
  const words = await row.getByText("Right answer:").first().boundingBox();
  expect(words?.width).toBeLessThanOrEqual(1);
  const chevron = await pictured.locator("svg").boundingBox();
  const small = await row.getByRole("img").boundingBox();
  const where = await row.getByText(/^Question 1/).boundingBox();
  expect(small?.width).toBeCloseTo(56, 0);
  expect(small?.x).toBeGreaterThan((where?.x ?? 0) + (where?.width ?? 0));
  const gap = (chevron?.x ?? 0) - ((small?.x ?? 0) + (small?.width ?? 0));
  expect(gap).toBeGreaterThanOrEqual(0);
  expect(gap).toBeLessThan(24);
  // And level with it.
  const middle = (box: typeof small) => (box?.y ?? 0) + (box?.height ?? 0) / 2;
  expect(Math.abs(middle(small) - middle(chevron))).toBeLessThan(4);
  await pictured.click();
  await expect(row.getByRole("img")).toHaveCount(3);
  // In one row on a phone of the usual width.
  const tops = await row
    .getByRole("img")
    .evaluateAll((all) => all.map((one) => one.getBoundingClientRect().top));
  expect(new Set(tops).size).toBe(1);
  await expect(row.getByText("Your answer", { exact: true })).toBeVisible();
  // A closed row says the question and its right answer, and opens to the rest.
  const blank = page.getByRole("button", { name: /Question 2 .* Left blank/ });
  await blank.click();
  await expect(blank).toHaveAttribute("aria-expanded", "true");
  const add = page.getByRole("button", { name: "Add to Retest: question 2" });
  await add.click();
  await expect(
    page.getByRole("button", { name: "Added to Retest: question 2" }),
  ).toBeVisible();
  // Sent, and still there once the list has been read back.
  await expect
    .poll(() => retests)
    .toMatchObject([{ item_id: "hsk2-full-1/L2/1", level: 2 }]);
  await page.screenshot({
    path: "test-results/mock-missed.png",
    fullPage: true,
  });
  await fitsSmallAndLarge(page);
  await page.getByRole("button", { name: "Done" }).click();
  await expect(page.getByText("223 / 300", { exact: true })).toBeVisible();
});

// One marked sentence, with made-up feedback.
const sentence = {
  test_result_id: ID,
  item_id: "hsk3-full-1/W2/1",
  answer_text: "我参加比赛。",
  feedback: {
    estimatedScore: 78,
    requiredWordUsed: true,
    criteria: [
      {
        id: "content",
        label: "Task & Content",
        score: 22,
        max: 25,
        note: "Says what the picture shows.",
      },
    ],
    correctedText: "我参加比赛了。",
    edits: [
      { original: "比赛", corrected: "比赛了", reason: "It has happened." },
    ],
    suggestedVocab: [
      { word: "爱", pinyin: "ài", level: 1, meanings: ["to love"] },
    ],
  },
};

test("a written sentence shows its feedback", async ({ page }) => {
  await stored(page, final);
  await page.route("https://supabase.test/**/writing_submissions**", (route) =>
    route.fulfill({ json: [sentence] }),
  );
  await page.goto(ADDRESS);
  await page.getByRole("button", { name: "Writing feedback" }).click();
  await expect(page.getByText("Estimated scores")).toBeVisible();
  await expect(page.getByText("78 / 100", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Score breakdown" }).click();
  await expect(page.getByText("Says what the picture shows.")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Save to Vocabulary: 爱" }),
  ).toBeVisible();
  await page.screenshot({
    path: "test-results/mock-writing.png",
    fullPage: true,
  });
  await fitsSmallAndLarge(page);
});

test("with doubled text no control is focused behind Done", async ({
  page,
}) => {
  await stored(page, final);
  await page.route("https://supabase.test/**/writing_submissions**", (route) =>
    route.fulfill({ json: [sentence] }),
  );
  await page.setViewportSize({ width: 320, height: 640 });
  for (const [address, reads] of [
    [ADDRESS, "223 / 300"],
    [`${ADDRESS}/writing`, "78 / 100"],
  ] as const) {
    await page.goto(address);
    await expect(page.getByText(reads, { exact: true })).toBeVisible();
    await doubleText(page);
    await restsAboveDock(page, page.getByRole("button", { name: "Done" }));
  }
});

test("the score card takes the focus without a ring", async ({ page }) => {
  await stored(page, final);
  await page.goto(ADDRESS);
  const card = page.locator("section[tabindex]");
  await expect(card).toBeVisible();
  // As when the score arrives: nothing was tapped or typed before.
  await card.focus();
  await expect(card).toBeFocused();
  await expect(card).toHaveCSS("outline-style", "none");
  // Whoever moves by keyboard still sees where they are.
  await page.keyboard.press("Tab");
  await expect(page.locator(":focus")).toHaveCSS("outline-style", "solid");
});

test("a small picture that does not load is said in words", async ({
  page,
}) => {
  await stored(page, {
    ...final,
    level: 2,
    form_id: "hsk2-full-1",
    missed: [{ itemId: "hsk2-full-1/L1/1", answer: "B" }],
  });
  await page.route("**/images/**", (route) => route.abort());
  await page.route("**/writing/*.webp*", (route) => route.abort());
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto(`${ADDRESS}/review`);
  const row = page.getByRole("button", { name: /Question 1 / });
  await expect(row.getByText("Right answer:")).toBeVisible();
  await expect(row.locator("img")).toHaveCount(0);
  await expect(row).toHaveAccessibleName(/Right answer: \S/);
  await fits(page);
  await doubleText(page);
  await fits(page);
  await expect(row.getByText("Right answer:")).toBeVisible();
});

test("a result that waits to be marked says that the server wakes", async ({
  page,
}) => {
  await stored(page, marking);
  const wake = await asleep(page.context(), ["marking"]);
  await page.goto(ADDRESS);
  await saysWaking(page, "mock-marking");
  wake();
  await expect(page.getByText(WAKING)).toBeHidden();
});
