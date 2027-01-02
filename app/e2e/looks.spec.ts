// The looks of the shared components that a unit test cannot see, on
// /showcase.html.

import { boxes } from "./boxes";
import { expect, test, type Page } from "@playwright/test";

const SECTIONS = [
  "writing",
  "vocabulary",
  "listening",
  "testme",
  "account",
] as const;

async function open(page: Page, query: string) {
  await page.goto(`/showcase.html${query}`);
  await page.locator("button").first().waitFor();
  await page.evaluate(() => document.fonts.ready);
}
const looks = (page: Page) => open(page, "?looks=vocabulary");

// Every text that stands on the page, against the pixels it stands on: the
// glyphs are hidden, the page is pictured, and each text's colour is compared
// with what is where it was. Gradients, tints and the large characters behind
// are all in the picture. A text that is shown and cannot be measured fails
// too. Not measured at all: what ::before, ::after and list markers write, SVG
// text (painted by `fill`), a select's choice, text inside pictures, and what
// filters other than opacity, blend modes or a shadow do to a colour.
async function unreadable(page: Page) {
  const { texts, unmeasured } = await page.evaluate(() => {
    (document.activeElement as HTMLElement | null)?.blur();
    const found: { text: string; color: string; rects: DOMRect[] }[] = [];
    const unmeasured: string[] = [];
    const add = (
      element: Element,
      text: string,
      color: string,
      rects: DOMRect[],
    ) => {
      const style = getComputedStyle(element);
      // Not there to be seen: not drawn, only heard, or the large characters
      // behind, which are decoration.
      if (!element.checkVisibility({ visibilityProperty: true })) return;
      if (style.clipPath === "inset(50%)") return;
      if (parseFloat(style.fontSize) > 100) return;
      let faded = false;
      for (let at: Element | null = element; at; at = at.parentElement) {
        const { opacity, filter } = getComputedStyle(at);
        faded ||= Number(opacity) < 1 || /opacity\((?!1\))/.test(filter);
      }
      if (faded) unmeasured.push(`${text}: faded by opacity`);
      else if (rects.length === 0) unmeasured.push(`${text}: has no box`);
      else {
        element.setAttribute("data-probe", "");
        // The rectangles are of the window: the picture is of the whole page.
        found.push({
          text,
          color,
          rects: rects.map(
            (r) => new DOMRect(r.x + scrollX, r.y + scrollY, r.width, r.height),
          ),
        });
      }
    };
    const walker = document.createTreeWalker(
      document.body,
      NodeFilter.SHOW_TEXT,
    );
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const element = node.parentElement;
      const text = node.textContent?.trim();
      // A textarea is measured below, with the inputs.
      if (!element || !text || element.closest("textarea")) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      // A line cut with an ellipsis is seen only as far as its box.
      const box = element.getBoundingClientRect();
      const cut = getComputedStyle(element).textOverflow === "ellipsis";
      const rects = Array.from(range.getClientRects(), (r) =>
        cut
          ? new DOMRect(r.x, r.y, Math.min(r.width, box.right - r.x), r.height)
          : r,
      ).filter((r) => r.width > 2 && r.height > 2);
      add(element, text, getComputedStyle(element).webkitTextFillColor, rects);
    }
    for (const input of document.querySelectorAll<
      HTMLInputElement | HTMLTextAreaElement
    >("input, textarea")) {
      const shown = input.value ? undefined : "::placeholder";
      const box = input.getBoundingClientRect();
      // Not to its very end: the field's round corner is there, and no text.
      add(
        input,
        input.value || input.placeholder,
        getComputedStyle(input, shown).webkitTextFillColor,
        [new DOMRect(box.x, box.y, box.width - 16, box.height)],
      );
    }
    return {
      unmeasured,
      texts: found.map((t) => ({
        ...t,
        rects: t.rects.map(({ x, y, width, height }) => ({
          x,
          y,
          width,
          height,
        })),
      })),
    };
  });
  const hidden = await page.addStyleTag({
    content: `[data-probe], [data-probe]::placeholder {
      -webkit-text-fill-color: transparent !important;
      transition: none !important;
    }`,
  });
  const picture = await page.screenshot({ fullPage: true, scale: "css" });
  await hidden.evaluate((style) => {
    (style as Element).remove();
  });
  const measured = await page.evaluate(
    async ({ texts, source }) => {
      const image = new Image();
      image.src = source;
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = image.width;
      canvas.height = image.height;
      const context = canvas.getContext("2d", { willReadFrequently: true });
      const dot = document.createElement("canvas").getContext("2d", {
        willReadFrequently: true,
      });
      if (!context || !dot) throw new Error("no canvas");
      context.drawImage(image, 0, 0);
      const luminance = (rgb: number[]) => {
        const [r = 0, g = 0, b = 0] = rgb.map((v) => {
          const c = v / 255;
          return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
        });
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      };
      return texts.flatMap(({ text, color, rects }) => {
        dot.clearRect(0, 0, 1, 1);
        dot.fillStyle = color;
        dot.fillRect(0, 0, 1, 1);
        const [r = 0, g = 0, b = 0, a = 0] = dot.getImageData(0, 0, 1, 1).data;
        const outside = rects.some(
          (rect) =>
            rect.x < 0 ||
            rect.y < 0 ||
            rect.x + rect.width > image.width + 1 ||
            rect.y + rect.height > image.height + 1,
        );
        if (outside) return [`${text}: outside the picture`];
        let worst = 21;
        for (const rect of rects) {
          const { data } = context.getImageData(
            Math.ceil(rect.x) + 1,
            Math.ceil(rect.y) + 1,
            Math.max(1, Math.floor(rect.width) - 2),
            Math.max(1, Math.floor(rect.height) - 2),
          );
          for (let i = 0; i < data.length; i += 4) {
            const under = [data[i] ?? 0, data[i + 1] ?? 0, data[i + 2] ?? 0];
            const over = [r, g, b].map(
              (v, c) => (v * a + (under[c] ?? 0) * (255 - a)) / 255,
            );
            const [low = 0, high = 0] = [
              luminance(under),
              luminance(over),
            ].sort((x, y) => x - y);
            worst = Math.min(worst, (high + 0.05) / (low + 0.05));
          }
        }
        return worst < 4.5 ? [`${text}: ${worst.toFixed(2)}`] : [];
      });
    },
    { texts, source: `data:image/png;base64,${picture.toString("base64")}` },
  );
  return [...unmeasured, ...measured];
}

test("a text that cannot be measured is not passed over", async ({ page }) => {
  await looks(page);
  await page.evaluate(() => {
    const add = (text: string, style: string) => {
      const element = document.createElement("p");
      element.textContent = text;
      element.style.cssText = style;
      document.body.append(element);
    };
    add("faded", "opacity: 0.5");
    add("flat", "font-size: 0");
    add("away", "position: absolute; left: -500px; top: 0");
    add("filtered", "filter: opacity(0.5)");
    add("filled", "-webkit-text-fill-color: white; background: white");
    const area = document.body.appendChild(document.createElement("textarea"));
    area.value = "typed";
    area.style.cssText = "color: white; background: white";
  });
  expect((await unreadable(page)).sort()).toEqual([
    "away: outside the picture",
    "faded: faded by opacity",
    "filled: 1.00",
    "filtered: faded by opacity",
    "flat: has no box",
    "typed: 1.00",
  ]);
});

const PAGES = [
  "",
  "?writing",
  "?long",
  "?parts",
  "?parts-long",
  "?dialogs",
  "?fill",
  ...SECTIONS.map((section) => `?looks=${section}`),
];

// docs/code-standards.md §4 rule 12.
for (const query of PAGES)
  for (const width of [390, 1280])
    test(`every text is readable on what is behind it, showcase${query} at ${String(width)}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 844 });
      await open(page, query);
      expect(await unreadable(page)).toEqual([]);
    });

// The colour in the middle of an element, as it is painted.
async function painted(page: Page, selector: string) {
  const picture = await page.locator(selector).screenshot();
  return page.evaluate(
    async (source) => {
      const image = new Image();
      image.src = source;
      await image.decode();
      const context = document.createElement("canvas").getContext("2d");
      if (!context) throw new Error("no canvas");
      context.drawImage(image, -image.width / 2, -image.height / 2);
      return Array.from(context.getImageData(0, 0, 1, 1).data.slice(0, 3));
    },
    `data:image/png;base64,${picture.toString("base64")}`,
  );
}

// docs/contracts/app.md, Shared UI.
test("a finished deck has a green count and a green bar", async ({ page }) => {
  await looks(page);
  const count = page.getByText("5 / 5");
  await expect(count).toHaveCSS("color", "rgb(21, 102, 66)");
  await expect(page.getByText("3 / 10")).toHaveCSS(
    "color",
    "rgb(107, 102, 128)",
  );
  const bar = await painted(page, "[data-finished] progress");
  // #2FA36B, give or take the screen's rounding.
  [47, 163, 107].forEach((channel, at) => {
    expect(Math.abs((bar[at] ?? 0) - channel)).toBeLessThanOrEqual(2);
  });
});

test("a word's tags stand under its meaning", async ({ page }) => {
  await looks(page);
  const row = page.getByRole("button", { name: /^学习/ });
  const [meaning, tag] = await boxes(
    row.getByText(/^to study/),
    row.getByText("Learning", { exact: true }),
  );
  expect(tag?.y).toBeGreaterThanOrEqual(
    (meaning?.y ?? 0) + (meaning?.height ?? 0),
  );
});

test("a row that opens cuts its meaning to one line, and names it whole", async ({
  page,
}) => {
  await looks(page);
  const row = page.getByRole("button", { name: /^学习/ });
  const meaning = row.getByText(/^to study/);
  await expect(meaning).toHaveCSS("text-overflow", "ellipsis");
  const size = await meaning.evaluate((e) => ({
    cut: e.scrollWidth > e.clientWidth,
    height: e.clientHeight,
  }));
  expect(size.cut).toBe(true);
  expect(size.height).toBeLessThan(24);
  await expect(row).toHaveAccessibleName(/over years/);
  // One that opens nothing keeps it all.
  const read = page.getByText(/^to study/).nth(1);
  expect(await read.evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(true);
  expect((await read.boundingBox())?.height).toBeGreaterThan(24);
});

test("a tinted row is a pale fill without a shadow", async ({ page }) => {
  await looks(page);
  const row = page.getByText("喜欢").locator("../../..");
  await expect(row).toHaveCSS("box-shadow", "none");
  // The section's light end at 40% over the card, its dark end at 50%.
  await expect(row).toHaveCSS(
    "background-color",
    /^color\(srgb 0\.96705\d* 0\.98588\d* 1\)$/,
  );
  await expect(row).toHaveCSS(
    "border-top-color",
    /^color\(srgb 0\.90588\d* 0\.95098\d* 0\.99019\d*\)$/,
  );
});

test("in forced colours the picked chip is marked", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active" });
  await looks(page);
  const chip = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const fill = (name: string) =>
    chip(name).evaluate((e) => getComputedStyle(e).backgroundColor);
  await expect(chip("All")).toHaveCSS("forced-color-adjust", "none");
  expect(await fill("All")).not.toBe(await fill("HSK 1"));
});

test("a plain disclosure has no box, only a line on top", async ({ page }) => {
  await looks(page);
  const box = page
    .getByRole("button", { name: "Rating breakdown" })
    .locator("..");
  await expect(box).toHaveCSS("border-top-width", "1px");
  await expect(box).toHaveCSS("border-left-width", "0px");
  await expect(box).toHaveCSS("border-bottom-width", "0px");
  await expect(box).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
});

test("filling tabs take the rest of a phone's screen only", async ({
  page,
}) => {
  await open(page, "?fill");
  const below = () =>
    page.getByRole("tabpanel").evaluate((panel) => {
      const column = panel.parentElement;
      if (!column) return NaN;
      return (
        column.getBoundingClientRect().bottom -
        parseFloat(getComputedStyle(column).paddingBottom) -
        panel.getBoundingClientRect().bottom
      );
    });
  expect(Math.abs(await below())).toBeLessThan(1);
  await page.setViewportSize({ width: 1280, height: 844 });
  expect(await below()).toBeGreaterThan(100);
});

test("a button that cannot be pressed is pale, a dangerous one pale red", async ({
  page,
}) => {
  await looks(page);
  const save = page.getByRole("button", { name: "Save" });
  // Vocabulary's 8% of the accent, lighter than the tinted button's 12%.
  await expect(save).toHaveCSS("color", "rgb(107, 102, 128)");
  await expect(save).toHaveCSS(
    "background-color",
    /^color\(srgb 0\.9347\d* 0\.9589\d* 0\.981\d*\)$/,
  );
  await expect(save).toHaveCSS("box-shadow", "none");
  const remove = page.getByRole("button", { name: "Delete forever" });
  await expect(remove).toHaveCSS("background-color", "rgb(240, 212, 214)");
  await expect(remove).toHaveCSS("color", "rgb(158, 37, 44)");
});

const option = (page: Page, text: string) =>
  page.getByRole("button", { name: new RegExp(`^A ${text} to study`) });

test("a picked right answer does not look like a skipped one", async ({
  page,
}) => {
  await looks(page);
  await expect(option(page, "picked right")).toHaveCSS(
    "border-top-width",
    "3px",
  );
  await expect(option(page, "skipped")).toHaveCSS("border-top-width", "1px");
});

test("in forced colours a pick not yet marked is as thick", async ({
  page,
}) => {
  await page.emulateMedia({ forcedColors: "active" });
  await looks(page);
  await expect(option(page, "picked to")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: /^A picked to study$/ }),
  ).toHaveCSS("border-top-width", "3px");
});

test("tabs and the level picker are as drawn", async ({ page }) => {
  await open(page, "");
  await expect(page.getByRole("tab", { name: "Today" })).toHaveCSS(
    "font-size",
    "13.5px",
  );
  await looks(page);
  await expect(page.getByRole("button", { name: /^HSK level/ })).toHaveCSS(
    "box-shadow",
    /0px 2px 8px/,
  );
});

// Where each backdrop of design/*.dc.html stands and how large it is, as the
// stylesheet places it: right, bottom or top and left, width and height.
const BACKDROPS = [
  [
    "?looks=listening",
    "svg[data-rings]",
    {
      "pointer-events": "none",
      right: "-90px",
      bottom: "-70px",
      width: "300px",
      height: "300px",
    },
  ],
  [
    "?looks=listening",
    "span[lang=zh-CN]",
    {
      right: "-34px",
      bottom: "-24px",
      width: "220px",
      "font-size": "200px",
      opacity: "0.14",
    },
  ],
  [
    "?looks=testme",
    "svg[data-rings]",
    {
      "pointer-events": "none",
      right: "-80px",
      bottom: "-56px",
      width: "260px",
      height: "260px",
    },
  ],
  [
    "?looks=account",
    "svg[data-rings]",
    {
      "pointer-events": "none",
      right: "-96px",
      top: "-64px",
      width: "320px",
      height: "320px",
    },
  ],
  [
    "?looks=account",
    "span[lang=zh-CN]",
    { left: "-34px", bottom: "-26px", "font-size": "240px", opacity: "0.07" },
  ],
  [
    "?onboarding",
    "svg[data-rings]",
    {
      "pointer-events": "none",
      right: "-90px",
      bottom: "-60px",
      width: "280px",
      height: "280px",
    },
  ],
] as const;

test("each backdrop stands where it is drawn, and forced colours hide it", async ({
  page,
}) => {
  for (const [query, selector, styles] of BACKDROPS) {
    await page.emulateMedia({ forcedColors: "none" });
    await open(page, query);
    const drawn = page.locator(`${selector}[aria-hidden=true]`);
    for (const [name, value] of Object.entries(styles))
      await expect(drawn, `${query} ${selector}`).toHaveCSS(name, value);
    await page.emulateMedia({ forcedColors: "active" });
    await expect(drawn).toBeHidden();
  }
});

test("the drawing behind is cut by the window, not by the column", async ({
  page,
}) => {
  await open(page, "?looks=writing");
  const glyph = page.locator("span[lang=zh-CN][aria-hidden=true]");
  // Narrower than the drawing reaches, and wider.
  for (const width of [450, 1280]) {
    await page.setViewportSize({ width, height: 844 });
    await glyph.scrollIntoViewIfNeeded();
    // What is clipped away is not hit: 5 px past the column's right side.
    const hit = await glyph.evaluate((drawn) => {
      const column = drawn.parentElement?.getBoundingClientRect();
      const { top, height } = drawn.getBoundingClientRect();
      const x = (column?.right ?? 0) + 5;
      return document.elementFromPoint(x, top + height / 2) === drawn;
    });
    expect(hit, String(width)).toBe(true);
    // And nothing to scroll to sideways.
    expect(
      await page.evaluate(() => {
        scrollTo(1000, scrollY);
        return scrollX;
      }),
    ).toBe(0);
  }
});

test("Test Me's target holds light, and the hub marks its middle", async ({
  page,
}) => {
  await open(page, "?looks=testme");
  // The card at 32%, and the accent at 35%.
  await expect(page.locator("svg[data-rings] circle").nth(2)).toHaveCSS(
    "fill",
    "color(srgb 1 1 1 / 0.32)",
  );
  await expect(page.locator("circle[data-dot]")).toHaveCSS(
    "fill",
    /^color\(srgb 0\.878\d* 0\.478\d* 0\.294\d* \/ 0\.35\)$/,
  );
});

test("学 is drawn in the brush font", async ({ page }) => {
  await open(page, "?looks=account");
  const session = await page.context().newCDPSession(page);
  await session.send("DOM.enable");
  await session.send("CSS.enable");
  const { root } = await session.send("DOM.getDocument", { depth: -1 });
  const { nodeId } = await session.send("DOM.querySelector", {
    nodeId: root.nodeId,
    selector: "span[lang=zh-CN]",
  });
  const fonts = async () =>
    (await session.send("CSS.getPlatformFontsForNode", { nodeId })).fonts.map(
      (font) => font.familyName,
    );
  await expect.poll(fonts).toEqual(["Ma Shan Zheng"]);
});
