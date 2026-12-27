import type { Locator } from "@playwright/test";

// Where several things are, all at one moment and in their final letters.
// Measured one by one, a font that arrives in between moves only some.
export async function boxes(...locators: Locator[]) {
  const [first] = locators;
  if (!first) return [];
  const elements = await Promise.all(
    locators.map(async (locator) => {
      await locator.waitFor();
      return locator.elementHandle();
    }),
  );
  return first.page().evaluate(async (all) => {
    // Asked for before the page is laid out, the fonts would read as ready.
    document.body.getBoundingClientRect();
    await document.fonts.ready;
    return all.map((element) => {
      const { x, y, width, height } = (
        element as Element
      ).getBoundingClientRect();
      return { x, y, width, height };
    });
  }, elements);
}
