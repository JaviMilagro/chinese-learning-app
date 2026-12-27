// Computer delivery (docs/test-me.md §3.2): a character is typed by its pinyin
// and picked.

import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { expect, test } from "vitest";
import { button } from "../../lib/test-media";
import { candidatesFor } from "./candidates";
import { item } from "./testPaper";
import { Pick } from "./Writing";

const asked = item("W2", 1, "write_char_pinyin");

function open(first?: string) {
  const held = { current: first };
  function Box() {
    const [picked, setPicked] = useState(first);
    return (
      <Pick
        item={asked}
        picked={picked}
        onPick={(value) => {
          held.current = value ?? undefined;
          setPicked(value ?? undefined);
        }}
      />
    );
  }
  render(<Box />);
  return held;
}
const type = (value: string) => {
  fireEvent.change(screen.getByRole("textbox"), { target: { value } });
};

test("a syllable offers the characters read so, however its tone is typed", () => {
  const offered = candidatesFor("xue");
  expect(offered).toContain("学");
  expect(offered).toContain("雪");
  for (const typed of ["xué", "xue2", " XUE "])
    expect(candidatesFor(typed)).toEqual(offered);
  expect(candidatesFor("nv")).toContain("女");
  expect(candidatesFor("")).toEqual([]);
  expect(candidatesFor("x")).toEqual([]);
});

test("one is picked, and a second tap takes it back", () => {
  const held = open();
  expect(screen.queryByRole("button")).toBeNull();
  type("xue");
  fireEvent.click(button("学"), { detail: 1 });
  fireEvent.click(button("学"), { detail: 2 });
  expect(held.current).toBe("学");
  expect(button("学").getAttribute("aria-pressed")).toBe("true");
  fireEvent.click(button("学"));
  expect(held.current).toBeUndefined();
});

test("what was picked before stands there with nothing typed", () => {
  open("学");
  expect(button("学").getAttribute("aria-pressed")).toBe("true");
});

test("how many are offered, or that none are, is said", () => {
  open();
  const said = () => screen.getByRole("status").textContent;
  expect(said()).toBe("");
  type("xue");
  expect(said()).toBe(`${String(candidatesFor("xue").length)} characters`);
  type("nü");
  expect(said()).toBe("1 character");
  type("qqq");
  expect(said()).toBe("No character for this pinyin");
});

test("taking the pick back leaves the focus in the box", () => {
  open("学");
  button("学").focus();
  fireEvent.click(button("学"));
  expect(screen.queryByRole("button")).toBeNull();
  expect(document.activeElement).toBe(screen.getByRole("textbox"));
});
