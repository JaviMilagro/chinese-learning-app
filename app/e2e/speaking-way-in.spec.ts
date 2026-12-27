// From the Test Me hub into HSK Speaking, in the app itself, with the stand-ins
// for the project and the server (docs/contracts/app.md, Open sections).

import { expect, test } from "@playwright/test";
import { fits } from "./fits";
import { signedIn } from "./learner";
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

test("a learner at HSK 3 opens the practice, and an answer is sent as it is", async ({
  page,
}) => {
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

  await page.goto("/test?tab=speaking");
  await page.getByRole("button", { name: "Practise speaking" }).click();
  await page.getByRole("button", { name: "Start" }).click();
  await page.getByRole("button", { name: "Play sentence" }).click();
  await expect(page.locator("p[role=status]")).toHaveText("Recording");
  await page.waitForTimeout(1200);
  await page.getByRole("button", { name: "Done" }).click();
  // Without one of the made-up microphone's beeps it is rightly called quiet.
  const quiet = page.getByRole("button", { name: "Send it anyway" });
  const answered = page.getByRole("button", { name: "Finish part 1" });
  await expect(quiet.or(answered)).toBeVisible();
  if (await quiet.isVisible()) await quiet.click();
  await expect(answered).toBeVisible();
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
