// What each section draws behind its screens (design/*.dc.html).

import { cleanup, render } from "@testing-library/react";
import type { ComponentProps } from "react";
import { afterEach, expect, test } from "vitest";
import { sections } from "../lib/theme";
import { SectionBackground } from "./SectionBackground";

afterEach(cleanup);

type Props = ComponentProps<typeof SectionBackground>;

const drawn = (props: Omit<Props, "children">) => {
  cleanup();
  const { container } = render(
    <SectionBackground {...(props as Props)}>text</SectionBackground>,
  );
  return {
    glyphs: [...container.querySelectorAll('[lang="zh-CN"]')].map(
      (e) => e.textContent,
    ),
    rings: container.querySelector("[data-rings]")?.getAttribute("data-rings"),
    circles: container.querySelectorAll("circle").length,
    page: container.firstElementChild as HTMLElement,
  };
};

test.each`
  props                                        | glyphs    | rings           | circles
  ${{ section: "writing" }}                    | ${["写"]} | ${undefined}    | ${0}
  ${{ section: "vocabulary" }}                 | ${["词"]} | ${undefined}    | ${0}
  ${{ section: "listening" }}                  | ${[]}     | ${"listening"}  | ${3}
  ${{ section: "listening", hub: true }}       | ${["听"]} | ${"listening"}  | ${3}
  ${{ section: "testme" }}                     | ${[]}     | ${"testme"}     | ${3}
  ${{ section: "talk" }}                       | ${[]}     | ${"talk"}       | ${3}
  ${{ section: "testme", hub: true }}          | ${[]}     | ${"testme"}     | ${4}
  ${{ section: "account" }}                    | ${[]}     | ${undefined}    | ${0}
  ${{ section: "account", art: "sign-in" }}    | ${["学"]} | ${"sign-in"}    | ${3}
  ${{ section: "account", art: "onboarding" }} | ${[]}     | ${"onboarding"} | ${2}
`(
  "$props",
  ({
    props,
    glyphs,
    rings,
    circles,
  }: {
    props: Omit<Props, "children">;
    glyphs: string[];
    rings: string | undefined;
    circles: number;
  }) => {
    const found = drawn(props);
    expect([found.glyphs, found.rings, found.circles]).toEqual([
      glyphs,
      rings,
      circles,
    ]);
    // Its own colours, for everything inside.
    const { accent } = sections[props.section];
    expect(found.page.style.getPropertyValue("--accent")).toBe(accent);
  },
);
