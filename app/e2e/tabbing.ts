import { expect, type Locator, type Page } from "@playwright/test";

// Each control above the docked buttons is reached by Tab while it lies at the
// foot of the window, behind them: it comes to rest above them.
export async function restsAboveDock(page: Page, docked: Locator) {
  const dock = await docked.locator("xpath=..").elementHandle();
  if (!dock) throw new Error("no docked buttons");
  const controls = page
    .locator("a[href], button:not(:disabled), input, summary, [tabindex='0']")
    .filter({ visible: true });
  let reached = 0;
  for (let next = 1; next < (await controls.count()); next++) {
    const control = controls.nth(next);
    if (await control.evaluate((at, under) => under.contains(at), dock)) break;
    await controls.nth(next - 1).evaluate((before: HTMLElement) => {
      before.focus({ preventScroll: true });
    });
    await control.evaluate((at) => {
      scrollBy(0, at.getBoundingClientRect().bottom - innerHeight);
    });
    await page.keyboard.press("Tab");
    await expect(control).toBeFocused();
    const at = await control.boundingBox();
    const top = (await docked.boundingBox())?.y ?? 0;
    expect((at?.y ?? 0) + (at?.height ?? 0)).toBeLessThanOrEqual(top + 0.5);
    reached++;
  }
  // A screen with nothing to reach would pass for one that is clear.
  expect(reached).toBeGreaterThan(0);
}
