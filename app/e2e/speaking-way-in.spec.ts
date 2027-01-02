// From the Test Me hub into HSK Speaking, in the app itself, with the stand-ins
// for the project and the server (docs/contracts/app.md, Open sections).

import { expect, test, type Page } from "@playwright/test";
import { fits } from "./fits";
import { signedIn } from "./learner";
import { asleep, saysWaking, WAKING } from "./sleeping";
import { settle } from "./settle";

test.use({
  permissions: ["microphone"],
  launchOptions: {
    args: [
      "--use-fake-device-for-media-stream",
      "--use-fake-ui-for-media-stream",
    ],
  },
});

const MADE = {
  level: 3,
  takeaway: "You kept going in every part.",
  grammarUsed: [],
  fixes: [
    {
      id: "fix1",
      wrongZh: "一个茶",
      wrongPy: "yí gè chá",
      rightZh: "一杯茶",
      rightPy: "yì bēi chá",
      note: "Tea comes in cups.",
      grammarId: null,
    },
  ],
  practicePhrases: [],
  words: [{ word: "茶", pinyin: "chá", level: 1, meanings: ["tea"] }],
  partChecks: [1, 2, 3].map((part) => ({
    part,
    state: "done",
    note: "You answered all of it.",
  })),
};

// The project and the server stood in, at HSK 3. Says what was sent to the
// server.
const standIns = async (page: Page) => {
  await signedIn(page.context());
  await page.route("https://supabase.test/**/profiles**", (route) =>
    route.fulfill({
      json: [
        {
          user_id: "00000000-0000-4000-8000-000000000001",
          display_name: "Ana",
          hsk_level: 3,
          highest_unlocked_level: 3,
          onboarded: true,
        },
      ],
    }),
  );
  const sent: { type: string | undefined; size: number }[] = [];
  await page.route("https://api.test/**", (route) => {
    const request = route.request();
    if (request.url().endsWith("/health"))
      return route.fulfill({ json: { ok: true, open: ["speaking"] } });
    if (request.url().endsWith("/speaking/feedback"))
      return route.fulfill({
        json: MADE,
        headers: { "access-control-allow-origin": "*" },
      });
    if (request.method() === "POST")
      sent.push({
        type: request.headers()["content-type"],
        size: request.postDataBuffer()?.length ?? 0,
      });
    return route.fulfill({
      json: { text: "你好", uncertain: [] },
      headers: { "access-control-allow-origin": "*" },
    });
  });

  return sent;
};

// Records the answer under way for a moment, and sends it.
const answer = async (page: Page, goOn: string) => {
  await expect(page.locator("p[role=status]")).toHaveText("Recording");
  await page.waitForTimeout(1200);
  await page.getByRole("button", { name: "Done" }).click();
  // Without one of the made-up microphone's beeps it is rightly called quiet.
  const quiet = page.getByRole("button", { name: "Send it anyway" });
  const answered = page.getByRole("button", { name: goOn });
  await expect(quiet.or(answered)).toBeVisible();
  if (await quiet.isVisible()) await quiet.click();
  await expect(answered).toBeVisible();
};

test("a learner at HSK 3 opens the practice, and an answer is sent as it is", async ({
  page,
}) => {
  const sent = await standIns(page);

  await page.goto("/test?tab=speaking");
  await page.getByRole("button", { name: "Practise speaking" }).click();
  await page.getByRole("button", { name: "Start" }).click();
  await page.getByRole("button", { name: "Play sentence" }).click();
  await answer(page, "Finish part 1");
  await fits(page);
  expect(sent).toHaveLength(1);
  expect(sent[0]?.type).toContain("audio/webm");
  expect(sent[0]?.size).toBeGreaterThan(0);

  // Leaving from within the app comes back to the tab.
  await page.getByRole("button", { name: "Back to Test Me" }).click();
  await settle(page);
  await page.getByRole("button", { name: "Leave" }).click();
  await expect(page).toHaveURL(/\/test\?tab=speaking/);
});

test("a finished practice shows its feedback on a narrow screen", async ({
  page,
}) => {
  await standIns(page);
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto("/test?tab=speaking");
  const press = (name: string) => page.getByRole("button", { name }).click();
  await press("Practise speaking");
  await press("Start");
  await press("Play sentence");
  await answer(page, "Finish part 1");
  await press("Finish part 1");
  await press("Start recording");
  await answer(page, "Finish part 2");
  await press("Finish part 2");
  await press("Start answer");
  await answer(page, "Finish part 3");
  await press("Finish part 3");

  await expect(page.getByText("Practice feedback")).toBeVisible();
  await expect(page.getByText("3 of 3 parts done")).toBeVisible();
  await fits(page);
  await page.getByRole("button", { name: "Part-by-part breakdown" }).click();
  await fits(page);
  await expect(page.getByRole("checkbox", { name: "Save 茶" })).toBeChecked();
});

// The tab, and the feedback of a practice the server slept through.
test("a server that sleeps is said on the tab and before the feedback", async ({
  page,
}) => {
  await standIns(page);
  // A later route wins, over the stand-ins' own answer to /health too.
  const wake = await asleep(page.context(), ["speaking"]);
  await page.unroute("https://api.test/**");
  await page.goto("/test?tab=speaking");
  await saysWaking(page, "speaking-tab");
  wake();
  await expect(
    page.getByRole("button", { name: "Practise speaking" }),
  ).toBeVisible();
  await expect(page.getByText(WAKING)).toBeHidden();
});
