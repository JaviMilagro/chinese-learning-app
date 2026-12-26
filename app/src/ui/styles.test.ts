// What the stylesheets take from the theme.

import { readdirSync, readFileSync } from "node:fs";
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

// docs/code-standards.md §1: lib/theme is the only source of colours.
test.each(Object.entries(FILES))("%s types no colour", (_, css) => {
  const rules = css.replace(/\/\*[\s\S]*?\*\//g, "");
  expect(rules.match(/#[0-9a-f]{3,8}\b|\b(rgb|hsl)a?\(/gi)).toBeNull();
  expect(
    rules.match(/:\s*(white|black|red|blue|green|gray|grey)\b/gi),
  ).toBeNull();
});

// docs/code-standards.md §1: so are radii and shadows.
test.each(Object.entries(FILES))("%s types no radius or shadow", (_, css) => {
  expect(css.match(/border-radius:(?!\s*(var\(|50%|0))[^;]*/g)).toBeNull();
  expect(css.match(/box-shadow:(?!\s*(var\(|none))[^;]*/g)).toBeNull();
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
