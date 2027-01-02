// The start screen of Talk To Me in a real browser (docs/talk-to-me.md §4.1).

import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { fits } from "./fits";
import { signedIn } from "./learner";
import { saysWaking, WAKING } from "./sleeping";
import { settle } from "./settle";
import { doubleText } from "./text";

const button = (page: Page, name: string | RegExp) =>
  page.getByRole("button", { name });

// What GET /health of the stand-in server says is open.
const serverOpens = (context: BrowserContext, ...open: string[]) =>
  context.route("https://api.test/health", (route) =>
    route.fulfill({
      json: { ok: true, open },
      headers: { "access-control-allow-origin": "*" },
    }),
  );

// What is open on the screen: nothing, or one of its two sheets.
const VIEWS = [
  ["the start screen", null],
  ["the topics", "Give me a topic"],
  ["the settings", "Conversation settings"],
] as const;

for (const width of [320, 390])
  for (const large of [false, true])
    for (const [name, opens] of VIEWS)
      test(`${name} at ${String(width)}px${large ? ", text twice its size" : ""}`, async ({
        page,
        context,
      }) => {
        await signedIn(context);
        await serverOpens(context, "talk");
        await page.setViewportSize({ width, height: 844 });
        await page.goto("/talk");
        await expect(button(page, "Start talking")).toBeVisible();
        if (opens) {
          await button(page, opens).click();
          await expect(page.getByRole("dialog")).toBeVisible();
        }
        const topics = page.getByRole("dialog").getByRole("link");
        if (opens === "Give me a topic")
          await expect(topics.first()).toBeVisible();
        // Once, with everything there: a second time would double it again.
        if (large) await doubleText(page);
        await fits(page);
        // The topics are links, which `fits` does not measure.
        expect(
          await topics.evaluateAll((all) =>
            all.filter(
              (link) =>
                link.getBoundingClientRect().right > window.innerWidth ||
                link.scrollWidth > link.clientWidth + 1,
            ),
          ),
        ).toEqual([]);
      });

test("closed, the screen says it is coming soon", async ({ page, context }) => {
  await signedIn(context);
  await serverOpens(context);
  await page.setViewportSize({ width: 320, height: 844 });
  await page.goto("/talk");
  await expect(page.getByText("Talk To Me is coming soon.")).toBeVisible();
  await expect(button(page, "Start talking")).toBeHidden();
  await doubleText(page);
  await fits(page);
});

// docs/contracts/app.md, A server that sleeps. The first try is lost, as on a
// server that wakes; with no connection the screen says that instead
// (data/open.test.tsx).
test("a server that sleeps is waited for and said, and the screen goes on by itself", async ({
  page,
  context,
}) => {
  await signedIn(context);
  let asked = 0;
  let awake: () => void = () => undefined;
  const woken = new Promise<void>((done) => {
    awake = done;
  });
  await context.route("https://api.test/health", async (route) => {
    asked += 1;
    if (asked === 1) return route.abort();
    await woken;
    return route.fulfill({
      json: { ok: true, open: ["talk"] },
      headers: { "access-control-allow-origin": "*" },
    });
  });
  await page.goto("/talk");
  await expect(page.getByText(WAKING)).toBeVisible();
  await expect(button(page, "Conversation settings")).toBeVisible();
  await expect(page.getByText("coming soon")).toBeHidden();
  await expect(page.getByText("needs a connection")).toBeHidden();
  await saysWaking(page, "talk-start");
  awake();
  await expect(button(page, "Start talking")).toBeVisible();
  await expect(page.getByText(WAKING)).toBeHidden();
});

test("a reload keeps the screen and the English help, and Back leaves it", async ({
  page,
  context,
}) => {
  await signedIn(context);
  await serverOpens(context, "talk");
  await page.goto("/");
  await page.goto("/talk");
  await button(page, "Conversation settings").click();
  await settle(page);
  await button(page, "None").click();
  // Keeping the pick takes a moment. Another tab of the app shows when it is
  // done, as a learner would see it.
  const other = await context.newPage();
  await expect(async () => {
    await other.goto("/talk");
    await button(other, "Conversation settings").click();
    await expect(button(other, "None")).toHaveAttribute(
      "aria-pressed",
      "true",
      {
        timeout: 2000,
      },
    );
  }).toPass();
  await other.close();
  await page.reload();
  await button(page, "Conversation settings").click();
  await expect(button(page, "None")).toHaveAttribute("aria-pressed", "true");
  await page.reload();
  await button(page, "Back to Home").click();
  await expect(page).toHaveURL(/\/$/);
});
