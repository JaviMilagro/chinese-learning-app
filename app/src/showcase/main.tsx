// The shared components in their states, at /showcase.html on the development
// server: Vocabulary, ?writing, ?parts, and ?long and ?parts-long for the longest texts.

import { StrictMode, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { writeTheme } from "../lib/theme";
import { lockHint } from "../lib/format";
import "../ui/base";
import { AudioButton } from "../ui/AudioButton";
import { LevelBadge } from "../ui/LevelBadge";
import { LevelPicker } from "../ui/LevelPicker";
import { QuizOption } from "../ui/QuizOption";
import { RatingBar } from "../ui/RatingBar";
import { RatingPill } from "../ui/RatingPill";
import { StatusTag } from "../ui/StatusTag";
import { WordRow } from "../ui/WordRow";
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

// A second of silence, so that the audio buttons have something to play.
const SOUND = `data:audio/wav;base64,${btoa(
  "RIFF$\x1f\x00\x00WAVEfmt \x10\x00\x00\x00\x01\x00\x01\x00@\x1f\x00\x00@\x1f\x00\x00\x01\x00\x08\x00data\x00\x1f\x00\x00" +
    "\x80".repeat(7936),
)}`;

const ANSWERS = [
  { letter: "A", text: "学习", pinyin: "xuéxí", meta: "to study" },
  { letter: "B", text: "休息", pinyin: "xiūxi", meta: "to rest" },
  { letter: "C", text: "喜欢", pinyin: "xǐhuan", meta: "to like" },
];

function Parts({ long = false }) {
  const [level, setLevel] = useState(2);
  const [picked, setPicked] = useState<string>();
  const [locked, setLocked] = useState<number>();
  const word = long ? "不好意思不好意思不好意思" : "学习";
  const meaning = long ? `${WORD}; to study` : "to study; to learn";
  return (
    <SectionBackground section="vocabulary">
      <ScreenHeader
        title="Words"
        backLabel="Back"
        onBack={nothing}
        trailing={
          <LevelPicker
            highestUnlockedLevel={2}
            value={level}
            onChange={setLevel}
            onLocked={setLocked}
          />
        }
      />
      {locked && <p role="status">{lockHint(locked, 2)}</p>}
      <WordRow
        word={word}
        pinyin="xuéxí"
        meanings={meaning.split("; ")}
        badge={<LevelBadge level={7} />}
        onOpen={nothing}
        trailing={
          <>
            <StatusTag status="mistake" />
            <AudioButton compact src={SOUND} label={word} />
          </>
        }
      />
      <WordRow
        word={word}
        pinyin="xuéxí"
        meanings={meaning.split("; ")}
        trailing={<RatingPill rating="hard" days={long ? 999 : 1} />}
      />
      <AudioButton src={SOUND} label={word} />
      <AudioButton slow src="/missing.mp3" label={word} />
      <AudioButton slow compact src={SOUND} label={word} />
      {(["new", "learning", "due", "mastered"] as const).map((status) => (
        <StatusTag key={status} status={status} />
      ))}
      {ANSWERS.map(({ letter, text, pinyin, meta }) => (
        <QuizOption
          key={letter}
          letter={letter}
          text={long ? word : text}
          chinese
          pinyin={pinyin}
          meta={picked && (long ? meaning : meta)}
          chosen={picked === letter}
          mark={
            picked && (letter === "A" || letter === picked)
              ? letter === "A"
                ? "correct"
                : "wrong"
              : undefined
          }
          onPick={
            picked
              ? undefined
              : () => {
                  setPicked(letter);
                }
          }
        />
      ))}
      <RatingBar
        days={{ again: 1, hard: 2, good: 6, easy: long ? 999 : 15 }}
        onRate={nothing}
      />
    </SectionBackground>
  );
}

const PAGES: Record<string, () => ReactNode> = {
  "": Vocabulary,
  "?writing": Writing,
  "?long": Long,
  "?parts": () => <Parts />,
  "?parts-long": () => <Parts long />,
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
