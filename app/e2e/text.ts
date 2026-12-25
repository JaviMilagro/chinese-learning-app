import type { Page } from "@playwright/test";

// The browser's own "larger text": every size twice what it is.
export const doubleText = (page: Page) =>
  page.evaluate(() => {
    const sizes = Array.from(
      document.querySelectorAll<HTMLElement>("body *"),
      (element) =>
        [element, parseFloat(getComputedStyle(element).fontSize)] as const,
    );
    for (const [element, size] of sizes)
      element.style.fontSize = `${String(size * 2)}px`;
  });
