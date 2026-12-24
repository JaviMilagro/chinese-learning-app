// The shared components in their states, at /showcase.html on the development
// server.

import { StrictMode, useState } from "react";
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

writeTheme(document.documentElement);

const root = document.getElementById("root");
if (!root) throw new Error("showcase.html has no #root element");

createRoot(root).render(
  <StrictMode>
    <main>{location.search === "?writing" ? <Writing /> : <Vocabulary />}</main>
  </StrictMode>,
);
