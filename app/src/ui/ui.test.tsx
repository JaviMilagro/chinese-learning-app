import { act, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { expect, test, vi } from "vitest";
import { Button } from "./Button";
import { EmptyState } from "./EmptyState";
import { useMessage } from "./focus";
import { Loading, SLOW_MS } from "./Loading";
import { ProgressHeader } from "./ProgressHeader";
import { ScreenHeader } from "./ScreenHeader";
import { SearchField } from "./SearchField";
import { SectionBackground } from "./SectionBackground";
import { SegmentedTabs } from "./SegmentedTabs";

const button = (name: string) => screen.getByRole("button", { name });

// docs/code-standards.md §1, shared components: Button.
test("a button does not submit a form unless it says so", () => {
  const clicked = vi.fn();
  render(
    <>
      <Button onClick={clicked}>Start</Button>
      <Button type="submit">Send</Button>
      <Button disabled onClick={clicked}>
        Save
      </Button>
    </>,
  );
  fireEvent.click(button("Start"));
  fireEvent.click(button("Save"));
  expect(clicked).toHaveBeenCalledTimes(1);
  expect(button("Start").getAttribute("type")).toBe("button");
  expect(button("Send").getAttribute("type")).toBe("submit");
  // Each variant has its own look (design/ prototypes).
  expect(button("Start").className).toContain("primary");
});

// docs/code-standards.md §1: ScreenHeader. §4 rule 12: icon buttons are named.
test("a screen header names its back button and its screen", () => {
  const back = vi.fn();
  render(
    <ScreenHeader
      label="词汇 · cíhuì"
      title="Vocabulary"
      backLabel="Back to Home"
      onBack={back}
      trailing={<span>HSK 2</span>}
    />,
  );
  expect(
    button("Back to Home").querySelector("svg")?.getAttribute("aria-hidden"),
  ).toBe("true");
  fireEvent.click(button("Back to Home"));
  expect(back).toHaveBeenCalledOnce();
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
    "Vocabulary",
  );
  expect(screen.getByText("词汇 · cíhuì").getAttribute("lang")).toBe("zh-CN");
  expect(screen.getByText("HSK 2")).toBeTruthy();
});

// docs/code-standards.md §1: ProgressHeader.
test("a progress header says how far along the learner is", () => {
  const back = vi.fn();
  render(
    <ProgressHeader
      label="TRACE · HSK 2"
      current={3}
      total={10}
      backLabel="Back"
      onBack={back}
    />,
  );
  fireEvent.click(button("Back"));
  expect(back).toHaveBeenCalledOnce();
  expect(screen.getByText("3 / 10")).toBeTruthy();
  const bar = screen.getByRole<HTMLProgressElement>("progressbar", {
    name: "TRACE · HSK 2",
  });
  expect([bar.value, bar.max]).toEqual([3, 10]);
});

// docs/code-standards.md §1: ProgressHeader; docs/vocabulary.md §5.3.
test("a progress header takes its own count and a control on the right", () => {
  render(
    <ProgressHeader
      label="Reading"
      current={11}
      total={60}
      count="11-15 / 60"
      backLabel="Back"
      onBack={vi.fn()}
      trailing={<Button>Cards</Button>}
    />,
  );
  expect(screen.getByText("11-15 / 60")).toBeTruthy();
  expect(button("Cards")).toBeTruthy();
});

// docs/code-standards.md §1: SectionBackground.
test("a section page carries its colours, and its character is decoration", () => {
  render(
    <SectionBackground section="vocabulary">
      <p>Words</p>
    </SectionBackground>,
  );
  expect(screen.getByText("词").getAttribute("aria-hidden")).toBe("true");
  const page = screen.getByText("Words").closest<HTMLElement>("[style]");
  expect(page?.style.getPropertyValue("--action")).toBe("#256DB0");
});

test("Writing has its own character and grid", () => {
  const { container } = render(
    <SectionBackground section="writing">
      <p>Trace</p>
    </SectionBackground>,
  );
  expect(screen.getByText("写").getAttribute("aria-hidden")).toBe("true");
  expect(container.querySelector("svg")?.getAttribute("aria-hidden")).toBe(
    "true",
  );
});

// docs/code-standards.md §1: EmptyState.
test("an empty state says what is missing and offers the way out", () => {
  render(
    <EmptyState title="No characters found" action={<Button>Show all</Button>}>
      Nothing matches that search.
    </EmptyState>,
  );
  expect(screen.getByRole("heading").textContent).toBe("No characters found");
  expect(screen.getByText("Nothing matches that search.")).toBeTruthy();
  expect(button("Show all")).toBeTruthy();
});

// docs/code-standards.md §1: SegmentedTabs; §4 rule 12: keyboard and names.
const TABS = [
  { id: "today", label: "Today" },
  { id: "saved", label: "Saved", count: 4 },
  { id: "browse", label: "Browse" },
] as const;

function Tabs() {
  const [value, setValue] = useState<(typeof TABS)[number]["id"]>("today");
  return (
    <SegmentedTabs
      label="Vocabulary"
      tabs={TABS}
      value={value}
      onChange={setValue}
    >
      <p>{value} panel</p>
    </SegmentedTabs>
  );
}

test("tabs work with the keyboard alone", () => {
  render(<Tabs />);
  const tab = (name: string) => screen.getByRole("tab", { name });
  expect(screen.getByRole("tablist", { name: "Vocabulary" })).toBeTruthy();
  const panel = screen.getByRole("tabpanel");
  expect(tab("Today").getAttribute("aria-controls")).toBe(panel.id);
  // Tab reaches a panel with nothing to focus in it.
  expect(panel.tabIndex).toBe(0);
  // Only the selected tab is in the Tab order.
  expect(screen.getAllByRole("tab").map((t) => t.tabIndex)).toEqual([
    0, -1, -1,
  ]);
  for (const [key, from, to] of [
    ["ArrowRight", "Today", "Saved 4"],
    ["End", "Saved 4", "Browse"],
    ["ArrowRight", "Browse", "Today"],
    ["ArrowLeft", "Today", "Browse"],
    ["Home", "Browse", "Today"],
  ] as const) {
    // The page does not scroll as well.
    expect(fireEvent.keyDown(tab(from), { key })).toBe(false);
    expect(document.activeElement).toBe(tab(to));
    expect(tab(to).getAttribute("aria-selected")).toBe("true");
  }
  // Other keys, and the browser's shortcuts, are left alone.
  for (const modifier of ["altKey", "ctrlKey", "metaKey"])
    expect(
      fireEvent.keyDown(tab("Today"), { key: "ArrowLeft", [modifier]: true }),
    ).toBe(true);
  expect(fireEvent.keyDown(tab("Today"), { key: "a" })).toBe(true);
  fireEvent.click(tab("Saved 4"));
  expect(screen.getByRole("tabpanel", { name: "Saved 4" }).textContent).toBe(
    "saved panel",
  );
});

function Search() {
  const [value, setValue] = useState("");
  return (
    <SearchField
      label="Search words"
      placeholder="Hanzi, pinyin or English"
      value={value}
      onChange={setValue}
    />
  );
}

// docs/code-standards.md §1: SearchField.
test("a search can be cleared, and keeps the focus", () => {
  render(<Search />);
  const input = screen.getByRole<HTMLInputElement>("searchbox", {
    name: "Search words",
  });
  expect(screen.queryByRole("button")).toBeNull();
  fireEvent.change(input, { target: { value: "ni" } });
  expect(input.value).toBe("ni");
  fireEvent.click(button("Clear search"));
  expect(input.value).toBe("");
  expect(document.activeElement).toBe(input);
});

// docs/vocabulary.md, search: hanzi is typed with an input method.
test("the text of a composition is never lost or doubled", () => {
  render(<Search />);
  const input = screen.getByRole<HTMLInputElement>("searchbox");
  fireEvent.compositionStart(input);
  for (const value of ["n", "ni", "ni hao", "你好"]) {
    fireEvent.change(input, { target: { value } });
    expect(input.value).toBe(value);
  }
  fireEvent.compositionEnd(input);
  expect(input.value).toBe("你好");
});

// docs/contracts/app.md, Screens: the page is named and the heading focused.
test.each([
  [undefined, "Vocabulary · Learn Chinese"],
  ["Saved words", "Saved words · Learn Chinese"],
])("a screen header names the page (%j)", (documentTitle, expected) => {
  render(
    <ScreenHeader
      title="Vocabulary"
      {...(documentTitle && { documentTitle })}
      backLabel="Back"
      onBack={vi.fn()}
    />,
  );
  expect(document.title).toBe(expected);
  expect(document.activeElement).toBe(
    screen.getByRole("heading", { level: 1 }),
  );
});

// docs/contracts/app.md, Screens: a long wait offers a way out.
test("loading offers a reload after ten seconds", () => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  const { unmount } = render(<Loading />);
  act(() => {
    vi.advanceTimersByTime(SLOW_MS - 1);
  });
  expect(screen.getByRole("status").textContent).toBe("Loading…");
  act(() => {
    vi.advanceTimersByTime(1);
  });
  expect(screen.getByRole("alert").textContent).toContain("a long time");
  expect(button("Reload")).toBeTruthy();
  unmount();
  // A screen whose data came in time leaves no timer behind.
  render(<Loading />).unmount();
  expect(vi.getTimerCount()).toBe(0);
  vi.useRealTimers();
});

// docs/contracts/app.md, Screens: a message is shown once, then gone. Its key
// must not be one that a sibling has, such as a level's number.
test("a message beside an item keyed by a number goes when it should", () => {
  const errors = vi.spyOn(console, "error");
  function Screen() {
    const [message, say] = useMessage();
    return (
      <>
        {message}
        <p key={1}>Level 1</p>
        <Button
          onClick={() => {
            say("Saved.");
          }}
        >
          Say
        </Button>
        <Button
          onClick={() => {
            say(null);
          }}
        >
          Clear
        </Button>
      </>
    );
  }
  render(<Screen />);
  fireEvent.click(button("Say"));
  expect(screen.getByRole("alert").textContent).toBe("Saved.");
  expect(errors).not.toHaveBeenCalled();
  fireEvent.click(button("Clear"));
  expect(screen.queryByRole("alert")).toBeNull();
  errors.mockRestore();
});

// docs/contracts/app.md, Screens: the focus moves only on arrival.
test("a title that changes renames the page and leaves the focus", () => {
  const header = (title: string) => (
    <ScreenHeader
      title={title}
      backLabel="Back"
      onBack={vi.fn()}
      trailing={<Button>Level</Button>}
    />
  );
  const { rerender } = render(header("HSK 1 words"));
  button("Level").focus();
  rerender(header("HSK 2 words"));
  expect(document.title).toBe("HSK 2 words · Learn Chinese");
  expect(document.activeElement).toBe(button("Level"));
});

test("a button for a panel says whether it shows, and which it is", () => {
  render(
    <Button expanded controls="panel">
      Hide
    </Button>,
  );
  const button = screen.getByRole("button", { name: "Hide" });
  expect(button).toHaveAttribute("aria-expanded", "true");
  expect(button).toHaveAttribute("aria-controls", "panel");
});

test("a held key is one press of a button", () => {
  render(<Button>Ask</Button>);
  const button = screen.getByRole("button", { name: "Ask" });
  // Answered with false where the browser is told to make no click of it.
  expect(fireEvent.keyDown(button, { key: "Enter" })).toBe(true);
  expect(fireEvent.keyDown(button, { key: "Enter", repeat: true })).toBe(false);
});
