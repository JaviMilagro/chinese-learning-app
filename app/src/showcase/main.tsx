// The shared components in their states, at /showcase.html on the development
// server: Vocabulary, ?writing, and ?long for the longest texts.

import { StrictMode, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { writeTheme } from "../lib/theme";
import "../ui/base";
import { Button } from "../ui/Button";
import { EmptyState } from "../ui/EmptyState";
import { ProgressHeader } from "../ui/ProgressHeader";
import { ScreenHeader } from "../ui/ScreenHeader";
import { SearchField } from "../ui/SearchField";
import { SectionBackground } from "../ui/SectionBackground";
import { SegmentedTabs } from "../ui/SegmentedTabs";

const nothing = () => undefined;

const TABS = [
  { id: "today", label: "Today" },
  { id: "saved", label: "Saved", count: 4 },
  { id: "browse", label: "Browse" },
] as const;

function Vocabulary() {
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("today");
  const [query, setQuery] = useState("");
  return (
    <SectionBackground section="vocabulary">
      <ScreenHeader
        label="词汇 · cíhuì"
        title="Vocabulary"
        backLabel="Back to Home"
        onBack={nothing}
      />
      <SegmentedTabs
        label="Vocabulary"
        tabs={TABS}
        value={tab}
        onChange={setTab}
      >
        <SearchField
          label="Search words"
          placeholder="Hanzi, pinyin or English"
          value={query}
          onChange={setQuery}
        />
        <Button>Start review</Button>
        <Button variant="secondary">Learn new words</Button>
        <Button variant="ghost">See all</Button>
        <Button variant="danger">Delete</Button>
        <Button disabled>Save</Button>
      </SegmentedTabs>
    </SectionBackground>
  );
}

function Writing() {
  return (
    <SectionBackground section="writing">
      <ProgressHeader
        label="TRACE · HSK 2"
        current={3}
        total={10}
        backLabel="Back"
        onBack={nothing}
      />
      <h1>Trace</h1>
      <EmptyState
        title="No characters found"
        action={<Button variant="secondary">Show all HSK 2</Button>}
      >
        Nothing in HSK 2 matches that search. Try a character, pinyin or
        meaning.
      </EmptyState>
      <Button>Start writing</Button>
    </SectionBackground>
  );
}

const MANY = [
  { id: "today", label: "Today", count: 0 },
  { id: "saved", label: "Saved", count: 9999 },
  { id: "browse", label: "Browse" },
  { id: "mistakes", label: "Mistakes", count: 9999 },
  { id: "mastered", label: "Mastered", count: 9999 },
] as const;

const WORD = "Pneumonoultramicroscopicsilicovolcanoconiosis";

function Long() {
  const [tab, setTab] = useState<(typeof MANY)[number]["id"]>("today");
  const [query, setQuery] = useState(WORD);
  return (
    <SectionBackground section="vocabulary">
      <ScreenHeader
        label="词汇 · cíhuì"
        title="Vocabulary"
        backLabel="Back to Home"
        onBack={nothing}
        trailing={<Button variant="secondary">HSK 7–9</Button>}
      />
      <ScreenHeader title={WORD} backLabel="Back" onBack={nothing} />
      <ProgressHeader
        label="Reading and understanding"
        current={9999}
        total={9999}
        backLabel="Back"
        onBack={nothing}
        trailing={<Button variant="secondary">Cards</Button>}
      />
      <SegmentedTabs label="Many" tabs={MANY} value={tab} onChange={setTab}>
        <SearchField
          label="Search words"
          placeholder="Hanzi, pinyin or English"
          value={query}
          onChange={setQuery}
        />
        <Button>{WORD}</Button>
        <EmptyState title={WORD}>{WORD}</EmptyState>
      </SegmentedTabs>
    </SectionBackground>
  );
}

const PAGES: Record<string, () => ReactNode> = {
  "": Vocabulary,
  "?writing": Writing,
  "?long": Long,
};

writeTheme(document.documentElement);

const root = document.getElementById("root");
if (!root) throw new Error("showcase.html has no #root element");

const Page = PAGES[location.search] ?? Vocabulary;

createRoot(root).render(
  <StrictMode>
    <main>
      <Page />
    </main>
  </StrictMode>,
);
