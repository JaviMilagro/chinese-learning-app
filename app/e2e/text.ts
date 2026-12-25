import type { Page } from "@playwright/test";

// The browser's own "larger text": every size so many times what it is.
export const scaleText = (page: Page, times: number) =>
  page.evaluate((factor) => {
    const sizes = Array.from(
      document.querySelectorAll<HTMLElement>("body *"),
      (element) =>
        [element, parseFloat(getComputedStyle(element).fontSize)] as const,
    );
    for (const [element, size] of sizes)
      element.style.fontSize = `${String(size * factor)}px`;
  }, times);
export const doubleText = (page: Page) => scaleText(page, 2);
