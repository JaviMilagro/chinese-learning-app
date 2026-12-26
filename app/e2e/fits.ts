import { expect, type Page } from "@playwright/test";

// The page of a section clips what leaves it, so its own width says nothing:
// each thing to read or press is measured.
export const fits = async (page: Page) => {
  const outside = await page
    .locator("h1, h2, p, label, legend, input, button, strong, bdi")
    .evaluateAll((all) =>
      all
        .filter((element) => {
          // What is only heard is cut away to nothing.
          if (getComputedStyle(element).clipPath === "inset(50%)") return false;
          const { left, right } = element.getBoundingClientRect();
          return (
            left < -0.5 ||
            right > window.innerWidth + 0.5 ||
            // Not an inline element, which has no width of its own, nor a
            // line that is cut short with an ellipsis on purpose.
            (element.clientWidth > 0 &&
              // A box for typing scrolls what is longer than it.
              element.tagName !== "INPUT" &&
              getComputedStyle(element).textOverflow !== "ellipsis" &&
              element.scrollWidth > element.clientWidth + 1)
          );
        })
        .map((element) => element.outerHTML.slice(0, 80)),
    );
  expect(outside).toEqual([]);
  // `overflow-wrap: anywhere` overflows nothing: it breaks the word instead.
  const broken = await page.locator("h1, h2, h3, button").evaluateAll((all) =>
    all.flatMap((element) => {
      const texts = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
      const found: string[] = [];
      for (let node = texts.nextNode(); node; node = texts.nextNode()) {
        // What is there only to be read out is a pixel wide.
        if ((node.parentElement?.getBoundingClientRect().width ?? 0) === 1)
          continue;
        // Chinese may break between any two characters.
        for (const word of (node.textContent ?? "").matchAll(
          /[\p{Script=Latin}\p{Number}]+/gu,
        )) {
          const range = document.createRange();
          range.setStart(node, word.index);
          range.setEnd(node, word.index + word[0].length);
          const lines = new Set(
            Array.from(range.getClientRects(), (r) => Math.round(r.top)),
          );
          if (lines.size > 1) found.push(word[0]);
        }
      }
      return found;
    }),
  );
  expect(broken, "words broken between lines").toEqual([]);
};
