// The shared components in their states, at /showcase.html on the development
// server: Vocabulary, ?writing, ?parts, ?dialogs, ?long and ?parts-long for the
// longest texts, ?fill, ?onboarding, and ?looks=writing, vocabulary, listening, testme or
// account for the looks in each section's colours, and ?orb for the voice orb.

import { StrictMode, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import {
  statusTone,
  toneVariables,
  writeTheme,
  orbTones,
  type OrbMode,
  type Section,
} from "../lib/theme";
import { lockHint } from "../lib/format";
import { AudioButton } from "../ui/AudioButton";
import { AudioNotice } from "../ui/AudioNotice";
import { LevelBadge } from "../ui/LevelBadge";
import { NeuralOrb } from "../ui/NeuralOrb";
import { LevelPicker } from "../ui/LevelPicker";
import { QuizOption } from "../ui/QuizOption";
import { RatingBar } from "../ui/RatingBar";
import { RatingPill } from "../ui/RatingPill";
import { StatusTag } from "../ui/StatusTag";
import { WordRow } from "../ui/WordRow";
import { Button } from "../ui/Button";
import { Chips } from "../ui/Chips";
import { ConfirmDialog } from "../ui/ConfirmDialog";
import { Disclosure } from "../ui/Disclosure";
import { Sheet } from "../ui/Sheet";
import { useToast } from "../ui/Toast";
import { EmptyState } from "../ui/EmptyState";
import { ProgressHeader } from "../ui/ProgressHeader";
import { ScreenHeader } from "../ui/ScreenHeader";
import { SearchField } from "../ui/SearchField";
import { SectionBackground } from "../ui/SectionBackground";
import { SegmentedTabs } from "../ui/SegmentedTabs";
// Last, as main.tsx has it: the global rules then come after the components',
// which is the order that decides between two rules of one weight.
import "../ui/base";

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
        <Button variant="neutral">Already know</Button>
        <Button variant="tinted">Play again</Button>
        <Button variant="ghost">See all</Button>
        <Button variant="danger">Delete</Button>
        <Button disabled>Save</Button>
        <AudioButton small src={SOUND} label="the example sentence" />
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
        tags={<StatusTag status="new" />}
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

function Dialogs() {
  const [shown, setShown] = useState<"sheet" | "delete">();
  const [level, setLevel] = useState(2);
  const [typed, setTyped] = useState("");
  const [toast, say] = useToast();
  const close = () => {
    setShown(undefined);
  };
  return (
    <SectionBackground section="vocabulary">
      <ScreenHeader title="Profile" backLabel="Back" onBack={nothing} />
      {toast}
      <Button
        onClick={() => {
          setShown("sheet");
        }}
      >
        Choose a topic
      </Button>
      <Button
        variant="secondary"
        onClick={() => {
          setShown("delete");
        }}
      >
        Delete account
      </Button>
      <Button
        variant="secondary"
        onClick={() => {
          say("Added to review · due tomorrow");
        }}
      >
        Add to review
      </Button>
      <Disclosure label="View breakdown" count={3}>
        <p>Listening 72 of 100</p>
        <p>Reading 64 of 100</p>
      </Disclosure>
      {shown === "sheet" && (
        <Sheet title="Pick a topic" onClose={close}>
          <LevelPicker
            highestUnlockedLevel={2}
            value={level}
            onChange={setLevel}
            onLocked={nothing}
          />
          {Array.from({ length: 12 }, (_, i) => (
            <Button key={i} variant="secondary" onClick={close}>
              {`Topic ${String(i + 1)}`}
            </Button>
          ))}
        </Sheet>
      )}
      {shown === "delete" && (
        <ConfirmDialog
          title="Delete your account?"
          confirmLabel="Delete forever"
          danger
          confirmDisabled={typed !== "DELETE"}
          onConfirm={close}
          onCancel={close}
        >
          <p>This removes your progress and saved words. {WORD}</p>
          <label style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            Type DELETE to confirm
            <input
              value={typed}
              onChange={(event) => {
                setTyped(event.target.value);
              }}
            />
          </label>
        </ConfirmDialog>
      )}
    </SectionBackground>
  );
}

// A sign-out where a phone has it, near the bottom, whose action never ends.
function Leave() {
  const [asked, setAsked] = useState(false);
  const [busy, setBusy] = useState(false);
  return (
    <SectionBackground section="vocabulary">
      <ScreenHeader title="Profile" backLabel="Back" onBack={nothing} />
      <div
        style={{
          position: "fixed",
          right: 20,
          bottom: 36,
          left: 20,
          // The button takes the whole width.
          display: "flex",
          flexDirection: "column",
        }}
      >
        <Button
          variant="secondary"
          onClick={() => {
            setAsked(true);
          }}
        >
          Leave
        </Button>
      </div>
      {asked && (
        <ConfirmDialog
          title="Sign out?"
          confirmLabel="Sign out"
          danger
          busy={busy}
          onConfirm={() => {
            setBusy(true);
          }}
          onCancel={() => {
            setAsked(false);
          }}
        >
          <p>Your progress stays.</p>
        </ConfirmDialog>
      )}
    </SectionBackground>
  );
}

// A sheet with nothing in it but the picker, in a labelled group, and a
// confirm whose action never ends.
function Short() {
  const [open, setOpen] = useState(false);
  const [asked, setAsked] = useState(false);
  const [busy, setBusy] = useState(false);
  return (
    <SectionBackground section="vocabulary">
      <Button
        onClick={() => {
          setOpen(true);
        }}
      >
        Settings
      </Button>
      {open && (
        <Sheet
          title="Settings"
          onClose={() => {
            setOpen(false);
          }}
        >
          <section>
            <h3>Level</h3>
            <LevelPicker
              highestUnlockedLevel={2}
              value={2}
              onChange={nothing}
              onLocked={nothing}
            />
          </section>
          <Button
            variant="secondary"
            onClick={() => {
              setAsked(true);
            }}
          >
            Reset
          </Button>
          {asked && (
            <ConfirmDialog
              title="Reset?"
              confirmLabel="Yes, reset"
              busy={busy}
              onConfirm={() => {
                setBusy(true);
              }}
              onCancel={() => {
                setAsked(false);
              }}
            >
              <p>Your settings go.</p>
            </ConfirmDialog>
          )}
        </Sheet>
      )}
    </SectionBackground>
  );
}

// A section's first screen, or sign-in: where the most is drawn behind.
function backdropOf(section: Section) {
  if (section === "listening" || section === "testme")
    return { section, hub: true };
  if (section === "account") return { section, art: "sign-in" as const };
  return { section };
}

// The looks a section takes: a finished deck, the buttons that cannot be
// pressed, the rows and boxes, and the answers once picked.
function Looks({ section }: { section: Section }) {
  const [level, setLevel] = useState(2);
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("today");
  const [query, setQuery] = useState("");
  const [band, setBand] = useState<string | null>(null);
  const meanings = ["to study", "to learn something from somebody over years"];
  const options = [
    { said: "picked", chosen: true },
    { said: "picked right", chosen: true, mark: "correct" },
    { said: "skipped", chosen: false, mark: "correct", skipped: true },
    { said: "picked wrong", chosen: true, mark: "wrong" },
    { said: "neither", chosen: false },
  ] as const;
  return (
    <SectionBackground {...backdropOf(section)}>
      <ScreenHeader
        label="词汇 · cíhuì"
        title="Looks"
        backLabel="Back"
        onBack={nothing}
        trailing={
          <LevelPicker
            highestUnlockedLevel={2}
            value={level}
            onChange={setLevel}
            onLocked={nothing}
          />
        }
      />
      <Button variant="ghost">See all</Button>
      <SegmentedTabs label="Looks" tabs={TABS} value={tab} onChange={setTab}>
        <SearchField
          label="Search words"
          placeholder="Hanzi, pinyin or English"
          value={query}
          onChange={setQuery}
        />
        <Chips
          label="Level"
          options={[
            [null, "All"],
            ["1", "HSK 1"],
            ["2", "HSK 2"],
          ]}
          value={band}
          onPick={setBand}
        />
      </SegmentedTabs>
      <div data-finished style={toneVariables(statusTone.mastered)}>
        <ProgressHeader
          label="LEARN · HSK 2"
          current={5}
          total={5}
          backLabel="Back"
          onBack={nothing}
        />
      </div>
      <ProgressHeader
        label="REVIEW · HSK 2"
        current={3}
        total={10}
        backLabel="Back"
        onBack={nothing}
      />
      <Button>Start review</Button>
      <Button variant="secondary">Review due words</Button>
      <Button variant="neutral">Already know</Button>
      <Button variant="tinted">Play again</Button>
      <Button variant="danger">Delete</Button>
      <Button disabled>Save</Button>
      <Button variant="danger" disabled>
        Delete forever
      </Button>
      <AudioButton src={SOUND} label="学习" />
      <AudioButton slow src={SOUND} label="学习" />
      <AudioButton small src={SOUND} label="the example sentence" />
      <AudioButton compact src={SOUND} label="学习" />
      <WordRow
        word="学习"
        pinyin="xuéxí"
        meanings={meanings}
        badge={<LevelBadge level={7} />}
        tags={<StatusTag status="learning" />}
        onOpen={nothing}
      />
      <WordRow word="休息" pinyin="xiūxi" meanings={meanings} />
      <WordRow
        tinted
        word="喜欢"
        pinyin="xǐhuan"
        meanings={meanings}
        tags={<StatusTag status="mastered" />}
      />
      <Disclosure label="View breakdown" count={3}>
        <p>Listening 72 of 100</p>
      </Disclosure>
      <Disclosure plain label="Rating breakdown">
        <p>Good 4</p>
      </Disclosure>
      {options.map((option) => (
        <QuizOption
          key={option.said}
          letter="A"
          text={option.said}
          chosen={option.chosen}
          mark={"mark" in option ? option.mark : undefined}
          skipped={"skipped" in option}
          meta="to study"
          onPick={option.said === "picked" ? nothing : undefined}
        />
      ))}
      <RatingBar
        days={{ again: 1, hard: 2, good: 6, easy: 15 }}
        onRate={nothing}
      />
      <EmptyState title="Nothing due">Come back tomorrow.</EmptyState>
    </SectionBackground>
  );
}

// The one backdrop that no other page draws.
const Onboarding = () => (
  <SectionBackground section="account" art="onboarding">
    <Button>Start learning</Button>
  </SectionBackground>
);

// Tabs whose panel takes the rest of a phone's screen, with a foot.
function Fill() {
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("today");
  return (
    <SectionBackground section="vocabulary">
      <ScreenHeader title="Today" backLabel="Back" onBack={nothing} />
      <SegmentedTabs
        fill
        label="Fill"
        tabs={TABS}
        value={tab}
        onChange={setTab}
      >
        <p>Five new words.</p>
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            marginTop: "auto",
          }}
        >
          <Button>Start</Button>
        </div>
      </SegmentedTabs>
    </SectionBackground>
  );
}

const PAGES: Record<string, () => ReactNode> = {
  "?short": Short,
  "?leave": Leave,
  "": Vocabulary,
  "?writing": Writing,
  "?long": Long,
  "?parts": () => <Parts />,
  "?parts-long": () => <Parts long />,
  "?dialogs": Dialogs,
  "?fill": Fill,
  "?onboarding": Onboarding,
  "?looks=writing": () => <Looks section="writing" />,
  "?looks=vocabulary": () => <Looks section="vocabulary" />,
  "?looks=listening": () => <Looks section="listening" />,
  "?looks=testme": () => <Looks section="testme" />,
  "?looks=account": () => <Looks section="account" />,
  "?orb": () => (
    <>
      {(Object.keys(orbTones) as OrbMode[]).map((mode) => (
        <figure key={mode}>
          <NeuralOrb size={196} mode={mode} />
          <figcaption>{mode}</figcaption>
        </figure>
      ))}
    </>
  ),
};

writeTheme(document.documentElement);

const root = document.getElementById("root");
if (!root) throw new Error("showcase.html has no #root element");

const Page = PAGES[location.search] ?? Vocabulary;

createRoot(root).render(
  <StrictMode>
    <main>
      <Page />
      <AudioNotice />
    </main>
  </StrictMode>,
);
