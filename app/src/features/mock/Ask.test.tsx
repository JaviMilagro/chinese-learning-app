// The line over a question (docs/test-me.md §6).

import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { Ask } from "./Ask";

afterEach(cleanup);

const shown = (level: number) => {
  const { container } = render(
    <Ask numbers="3–4" type="listen_q_reply" level={level} />,
  );
  const spelt = [...container.querySelectorAll("rt")].map(
    (one) => one.textContent,
  );
  container.querySelectorAll("rt").forEach((one) => {
    one.remove();
  });
  return { said: container.textContent, spelt };
};

test.each([1, 2])("at HSK %i each word has its pinyin", (level) => {
  expect(shown(level)).toEqual({
    said: "第 3–4 题 · 听问题，选回答",
    spelt: ["dì", "tí", "tīng", "wèntí", "xuǎn", "huídá"],
  });
});

test("at HSK 3 it has none", () => {
  expect(shown(3)).toEqual({ said: "第 3–4 题 · 听问题，选回答", spelt: [] });
});
