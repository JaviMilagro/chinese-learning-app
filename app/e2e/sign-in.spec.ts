import { expect, test } from "@playwright/test";

// playwright.config.ts: the app under test talks to the stand-in project only.
test("a sign-in link is asked of the stand-in project", async ({ page }) => {
  const asked: string[] = [];
  await page.route("https://supabase.test/**", async (route) => {
    asked.push(new URL(route.request().url()).pathname);
    await route.fulfill({ json: {} });
  });
  await page.goto("/");
  await page.getByLabel("Email address").fill("learner@example.com");
  await page.getByRole("button", { name: "Email me a sign-in link" }).click();
  await expect(
    page.getByRole("heading", { name: "Check your inbox" }),
  ).toBeVisible();
  expect(asked).toEqual(["/auth/v1/otp"]);
});
