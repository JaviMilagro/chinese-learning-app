// What the stylesheets take from the theme.

import { readdirSync, readFileSync } from "node:fs";
import { posix } from "node:path";
import { expect, test } from "vitest";
import {
  answerTone,
  sectionVariables,
  sections,
  statusTone,
  toneVariables,
  writeTheme,
} from "../lib/theme";

// Read from disk: Vitest hands a test an empty string for a stylesheet.
const FILES = Object.fromEntries(
  readdirSync("src", { recursive: true, encoding: "utf8" })
    .filter((name) => name.endsWith(".css"))
    .map((name) => [
      name.replaceAll("\\", "/"),
      readFileSync(`src/${name}`, "utf8"),
    ]),
);

const written = () => {
  const root = document.createElement("div");
  writeTheme(root);
  return new Set([
    ...Array.from(root.style),
    ...Object.keys(sectionVariables("writing")),
    ...Object.keys(toneVariables(answerTone.correct)),
    ...Object.keys(toneVariables(statusTone.mastered)),
  ]);
};

test("there are stylesheets to check", () => {
  expect(Object.keys(FILES).length).toBeGreaterThan(5);
  expect(FILES["ui/base.css"]).toContain("--font-body");
  expect(Object.keys(FILES)).toContain("features/writing/hub.module.css");
});

// docs/code-standards.md §2: colours come from what lib/theme writes.
test.each(Object.entries(FILES))(
  "%s uses only custom properties that are written",
  (_, css) => {
    const own = new Set(css.match(/--[\w-]+(?=:)/g));
    const fonts = new Set(FILES["ui/base.css"]?.match(/--font-[\w-]+(?=:)/g));
    const theme = written();
    const unknown = [...css.matchAll(/var\((--[\w-]+)/g)]
      .map(([, name = ""]) => name)
      .filter((n) => !theme.has(n) && !fonts.has(n) && !own.has(n));
    expect(unknown).toEqual([]);
  },
);

// Every declaration of a stylesheet, its comments and quoted text taken out.
const declarations = (css: string) =>
  Array.from(
    css
      .replace(/\/\*[\s\S]*?\*\/|"[^"]*"|'[^']*'|url\([^)]*\)/g, "")
      .matchAll(/(?<=^|[;{}])\s*([-\w]+)\s*:([^;{}]*)(?=[;}]|$)/g),
    ([, name = "", value = ""]) => ({
      name: name.toLowerCase(),
      value: value.trim(),
    }),
  );

const NAMED_COLOURS = `aliceblue antiquewhite aqua aquamarine azure beige
bisque black blanchedalmond blue blueviolet brown burlywood cadetblue
chartreuse chocolate coral cornflowerblue cornsilk crimson cyan darkblue
darkcyan darkgoldenrod darkgray darkgreen darkgrey darkkhaki darkmagenta
darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen
darkslateblue darkslategray darkslategrey darkturquoise darkviolet deeppink
deepskyblue dimgray dimgrey dodgerblue firebrick floralwhite forestgreen
fuchsia gainsboro ghostwhite gold goldenrod gray green greenyellow grey
honeydew hotpink indianred indigo ivory khaki lavender lavenderblush
lawngreen lemonchiffon lightblue lightcoral lightcyan lightgoldenrodyellow
lightgray lightgreen lightgrey lightpink lightsalmon lightseagreen
lightskyblue lightslategray lightslategrey lightsteelblue lightyellow lime
limegreen linen magenta maroon mediumaquamarine mediumblue mediumorchid
mediumpurple mediumseagreen mediumslateblue mediumspringgreen
mediumturquoise mediumvioletred midnightblue mintcream mistyrose moccasin
navajowhite navy oldlace olive olivedrab orange orangered orchid
palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff
peru pink plum powderblue purple rebeccapurple red rosybrown royalblue
saddlebrown salmon sandybrown seagreen seashell sienna silver skyblue
slateblue slategray slategrey snow springgreen steelblue tan teal thistle
tomato turquoise violet wheat white whitesmoke yellow yellowgreen`
  .split(/\s+/)
  .join("|");
// A hex value, a function that makes a colour, or a colour's name, standing
// alone: not as part of a longer word such as a property's name.
const COLOUR = new RegExp(
  `#[0-9a-f]{3,8}\\b|(?<![\\w-])((rgba?|hsla?|hwb|lab|lch|oklab|oklch|color|device-cmyk)\\(|(${NAMED_COLOURS})(?![\\w-]))`,
  "i",
);
const typedColours = (css: string) =>
  declarations(css)
    .filter(({ value }) => COLOUR.test(value.replace(/--[\w-]+/g, "")))
    .map(({ name, value }) => `${name}: ${value}`);

// What a radius or a shadow may say beside what the theme writes.
const PLAIN = /^(none|0|50%|!important)$/i;
const onlyTheme = (value: string) =>
  value
    .replace(/var\(\s*--[\w-]+\s*\)/g, " ")
    .split(/[\s,/]+/)
    .every((part) => part === "" || PLAIN.test(part));
const typedShapes = (css: string) =>
  declarations(css)
    .filter(({ name, value }) =>
      // Every radius and shadow, a corner's and a custom property's too.
      /(radius|shadow)$|^--.*(radius|shadow)/.test(name)
        ? !onlyTheme(value)
        : /drop-shadow/i.test(
            value.replace(/drop-shadow\(\s*var\(\s*--[\w-]+\s*\)\s*\)/gi, ""),
          ),
    )
    .map(({ name, value }) => `${name}: ${value}`);

// docs/code-standards.md §1: lib/theme is the only source of colours.
test.each(Object.entries(FILES))("%s types no colour", (_, css) => {
  expect(typedColours(css)).toEqual([]);
});

// docs/code-standards.md §1: so are radii and shadows.
test.each(Object.entries(FILES))("%s types no radius or shadow", (_, css) => {
  expect(typedShapes(css)).toEqual([]);
});

test.each([
  "box-shadow: var(--shadow-card), 0 0 9px currentcolor",
  "box-shadow: none, 0 0 9px currentcolor",
  "BOX-SHADOW: 0 1px 2px currentcolor",
  "text-shadow: 0 1px currentcolor",
  "filter: drop-shadow(0 2px 3px currentcolor)",
  "--shadow-own: 0 1px 2px currentcolor",
  "border-top-left-radius: 22px",
  "border-start-start-radius: 22px",
  "border-radius: 0.5rem",
  "border-radius: 0 22px 22px 0",
  "border-radius: var(--radius-card) 22px",
  "border-radius: 50% 22px",
  "border-radius: var(--radius-card, 22px)",
])("a typed shape is found: %s", (declaration) => {
  expect(typedShapes(`.a {\n  ${declaration};\n}`)).toHaveLength(1);
});

test.each([
  "color: #fff",
  "color: oklch(0.5 0.1 200)",
  "color: Orange",
  "border: 1px solid red",
  "background: color-mix(in srgb, var(--card) 50%, white)",
  "--own: rgb(0 0 0)",
])("a typed colour is found: %s", (declaration) => {
  expect(typedColours(`.a {\n  ${declaration};\n}`)).toHaveLength(1);
});

test("what comes from the theme and the system passes", () => {
  const css = `/* red */
    .red:hover, a.white {
      border-radius: var(--radius-card) var(--radius-card) 0 0;
      box-shadow: var(--shadow-card), var(--shadow-float);
      filter: drop-shadow(var(--shadow-picture));
      color: var(--danger-pale-text);
      background: color-mix(in srgb, currentcolor 20%, transparent);
      white-space: nowrap;
      border: 1px solid CanvasText
    }`;
  expect([...typedColours(css), ...typedShapes(css)]).toEqual([]);
});

// docs/contracts/app.md, Layout: the built app puts the rules of two files in
// any order, so a rule that sets again what a composed class sets needs a
// stronger selector than that class has.
const rules = (css: string) =>
  Array.from(
    css.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{}]+)\{([^{}]*)\}/g),
    ([, selectors = "", body = ""]) => ({
      selectors: selectors
        .split(",")
        .map((selector) => selector.trim().replace(/\s+/g, " ")),
      set: declarations(`{${body}}`),
    }),
  );
const composed = (set: { name: string; value: string }[]) =>
  set.flatMap(({ name, value }) => {
    if (name !== "composes") return [];
    const [, classes = "", from] =
      /^([\w\s-]+?)(?:\s+from\s|$)/.exec(value) ?? [];
    return classes.split(/\s+/).map((of) => ({ of, from }));
  });
// A file is read with its quoted text kept: that is where the path is.
const composes = (css: string) =>
  Array.from(
    css.matchAll(/composes:\s*([\w\s-]+?)\s+from\s+"([^"]+)"/g),
    ([, classes = "", from = ""]) => ({ classes: classes.split(/\s+/), from }),
  );

// Every property a class sets, with those of what it composes. With `rest`,
// what its rules for `.name h2` and the like set.
function propertiesOf(
  files: Record<string, string>,
  file: string,
  name: string,
  rest: string,
): string[] {
  const css = files[file] ?? "";
  const of = (selector: string) =>
    rules(css)
      .filter(({ selectors }) => selectors.includes(selector))
      .flatMap(({ set }) => set);
  return [
    ...of(`.${name}${rest}`)
      .map((d) => d.name)
      .filter((n) => n !== "composes"),
    ...composed(of(`.${name}`)).flatMap(({ of: next }) =>
      from(css, next).flatMap((path) =>
        propertiesOf(files, path === "" ? file : join(file, path), next, rest),
      ),
    ),
  ];
}
// Where a composed class is: another file, or "" for the same one.
const from = (css: string, name: string) => {
  const found = composes(css).filter(({ classes }) => classes.includes(name));
  return found.length > 0 ? found.map((c) => c.from) : [""];
};
const join = (file: string, path: string) =>
  posix.join(posix.dirname(file), path);

const SHORTHAND =
  /^(margin|padding|inset|font|background|outline|overflow|transition|animation|list-style|text-decoration|border(-(top|right|bottom|left|color|width|style))?)$/;
const sets = (one: string, other: string) =>
  one === other ||
  (SHORTHAND.test(one) &&
    other.startsWith(`${one}-`) &&
    !other.endsWith("radius"));

// `.a` itself, or what starts from it: `.a h2`, `.a > p`, `.a:hover`.
// Not compared: a child rule with a descendant rule (`.a > h2`, `.card h2`).
const startsFrom = (selector: string, taker: string) =>
  selector === taker ||
  (selector.startsWith(taker) &&
    /^[ >+~:[]/.test(selector.slice(taker.length)));

function losingOverrides(files: Record<string, string>) {
  return Object.entries(files).flatMap(([file, css]) =>
    composes(css).flatMap(({ classes, from: path }) => {
      // The classes of this file that take them.
      const takers = rules(css)
        .filter(({ set }) =>
          composed(set).some(({ of }) => classes.includes(of)),
        )
        .flatMap(({ selectors }) => selectors);
      return rules(css).flatMap(({ selectors, set }) =>
        selectors.flatMap((selector) => {
          const taker = takers.find((t) => startsFrom(selector, t));
          if (taker === undefined) return [];
          // Their rule of the same shape is as strong as this one.
          const theirs = classes.flatMap((name) =>
            propertiesOf(
              files,
              join(file, path),
              name,
              selector.slice(taker.length),
            ),
          );
          return set
            .filter(
              ({ name }) =>
                name !== "composes" &&
                theirs.some((t) => sets(name, t) || sets(t, name)),
            )
            .map(({ name }) => `${file} ${selector} ${name}`);
        }),
      );
    }),
  );
}

test("no rule of one class overrides what it composes from another file", () => {
  expect(losingOverrides(FILES)).toEqual([]);
});

test("such an override is found, and a stronger one passes", () => {
  const files = {
    "ui/shared.css": ".card {\n  padding: 8px;\n}",
    "features/a.css": `.a {
      composes: card from "../ui/shared.css";
      padding-top: 40px;
    }
    div.a {
      padding: 0;
    }`,
  };
  expect(losingOverrides(files)).toEqual(["features/a.css .a padding-top"]);
});

test("so is one in a rule for what is inside", () => {
  const files = {
    "ui/shared.css": ".card {\n  gap: 0;\n}\n.card h2 {\n  margin: 0;\n}",
    "features/a.css": `.a {
      composes: card from "../ui/shared.css";
    }
    .a   h2 {
      margin-top: 4px;
    }
    div.a h2 {
      margin: 0;
    }
    .a p {
      margin: 0;
    }
    .ab h2 {
      margin: 0;
    }`,
  };
  expect(losingOverrides(files)).toEqual(["features/a.css .a h2 margin-top"]);
});

test("every section writes the same properties", () => {
  const names = Object.keys(sectionVariables("writing"));
  for (const section of Object.keys(sections))
    expect(
      Object.keys(sectionVariables(section as keyof typeof sections)),
    ).toEqual(names);
});

// One place for a mix of the accent with the card that two rules take.
test("no accent mix is typed twice, or where the theme writes it", () => {
  const mix =
    /color-mix\(\s*in srgb,\s*var\(--accent\) (\d+)%,\s*var\(--card\)\s*\)/g;
  const typed = Object.values(FILES).flatMap((css) =>
    Array.from(css.matchAll(mix), ([, percent = ""]) => percent),
  );
  const named = Object.values(sectionVariables("writing")).flatMap(
    (value) => /^color-mix\(.* (\d+)%, #FFFFFF\)$/.exec(value)?.[1] ?? [],
  );
  expect(named).toHaveLength(6);
  expect(
    typed.filter((p, i) => named.includes(p) || typed.indexOf(p) !== i),
  ).toEqual([]);
});
