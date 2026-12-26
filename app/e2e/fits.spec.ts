// The check other specs rely on, on pages made for it.

import { expect, test } from "@playwright/test";
import { fits } from "./fits";

const narrow = (tag: string, text: string) =>
  `<${tag} style="width: 40px; padding: 0; overflow-wrap: anywhere">${text}</${tag}>`;

for (const tag of ["button", "h1", "h2"])
  test(`fits fails when a ${tag} is narrower than its word`, async ({
    page,
  }) => {
    await page.setContent(narrow(tag, "Continue"));
    await expect(fits(page)).rejects.toThrow("words broken between lines");
  });

test("fits allows a break between words and between characters", async ({
  page,
}) => {
  await page.setContent(
    narrow("button", "a b c d e f g h") + narrow("h1", "学习中文学习中文"),
  );
  await fits(page);
});
