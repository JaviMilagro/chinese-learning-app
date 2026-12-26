// Choose characters (docs/writing.md §4): pick a session by hand from the
// level's characters. The picks and the search are in the address, so Back
// returns to them.

import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import {
  setLevel,
  useProfile,
  useReviewItems,
  type ReviewItem,
} from "../../data/functions";
import type { CharacterCard } from "../../lib/content-types";
import { plural } from "../../lib/format";
import { byId } from "../../lib/levels";
import { search, type SearchableWord } from "../../lib/pinyin";
import { status, type Status } from "../../lib/srs";
import { statusTone, toneVariables } from "../../lib/theme";
import { Button } from "../../ui/Button";
import { Dock } from "../../ui/Dock";
import { EmptyState } from "../../ui/EmptyState";
import { HubHeader } from "../../ui/HubHeader";
import { Loading } from "../../ui/Loading";
import { SearchField } from "../../ui/SearchField";
import { SectionBackground } from "../../ui/SectionBackground";
import { useNow } from "../../ui/useNow";
import { cards, cardsOf } from "./cards";
import styles from "./choose.module.css";
import { mistakes, practiseAddress } from "./session";

// The statuses a tile marks with a dot.
const DOTS = ["mistake", "due", "mastered"] as const;
// Read out.
const SPOKEN: Record<Status, string> = {
  new: "new",
  learning: "learning",
  due: "due for review",
  mistake: "mistake",
  mastered: "mastered",
};

// Due takes every mistake too, due or not (docs/writing.md §4).
const due = (state: Status) => state === "due" || state === "mistake";

type Tile = {
  card: CharacterCard;
  state: Status;
};

// Made once: the search keeps what it reads of each.
const SEARCHABLE = new Map<string, SearchableWord>(
  cards.map(({ char, pinyin, meaning }) => [
    char,
    { word: char, pinyin, meanings: [meaning] },
  ]),
);

// What the address keeps of the screen.
type View = Record<string, string>;

// The screen holds it and the address follows: the router changes the address a
// moment later, and a second tap worked out from it would undo the first.
function useView() {
  const [params, setParams] = useSearchParams();
  const [view, setView] = useState<View>(() => Object.fromEntries(params));
  useEffect(() => {
    const next = new URLSearchParams(
      Object.entries(view).filter(([, value]) => value),
    ).toString();
    if (next !== params.toString()) setParams(next, { replace: true });
  }, [view, params, setParams]);
  const change = (make: (old: View) => View) => {
    setView((old) => ({ ...old, ...make(old) }));
  };
  const reset = () => {
    setView({});
  };
  return { view, change, reset };
}

// Told apart by shape as well as colour.
const Dot = ({ state }: { state: Status }) => (
  <span
    className={styles.dot}
    data-status={state}
    style={toneVariables(statusTone[state])}
    aria-hidden="true"
  />
);

function CharTile({
  tile: { card, state },
  picked,
  onToggle,
}: {
  tile: Tile;
  picked: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      className={styles.tile}
      aria-pressed={picked}
      aria-label={`${card.char} ${card.pinyin}, ${card.meaning}, ${SPOKEN[state]}`}
      onClick={onToggle}
    >
      {picked ? (
        <svg
          className={styles.check}
          aria-hidden="true"
          width="14"
          height="14"
          viewBox="0 0 16 16"
        >
          <path d="M3 8.5l3.2 3.2L13 4.8" />
        </svg>
      ) : (
        (DOTS as readonly Status[]).includes(state) && <Dot state={state} />
      )}
      <span className={styles.char} lang="zh-CN">
        {card.char}
      </span>
      <span className={styles.pinyin}>{card.pinyin}</span>
      <span className={styles.meaning}>{card.meaning}</span>
    </button>
  );
}

function Picker({
  level,
  view,
  change,
}: {
  level: number;
  view: View;
  change: (make: (old: View) => View) => void;
}) {
  const items = useReviewItems("character");
  const navigate = useNavigate();
  const now = useNow(items);
  // Until the session shows, a second click must not open it again.
  const left = useRef(false);
  // Where the focus goes when the button that had it goes away.
  const tools = useRef<HTMLDivElement>(null);
  const start = useRef<HTMLButtonElement>(null);
  if (items === undefined) return <Loading />;

  const query = view.q ?? "";
  const type = (value: string) => {
    change(() => ({ q: value }));
  };

  const stored = new Map<string, ReviewItem>(
    items.map((item) => [item.itemKey, item]),
  );
  // A mistake is what Review mistakes lists.
  const missed = new Set(mistakes(level, items, now));
  const pool: Tile[] = cardsOf(level).map((card) => {
    const item = stored.get(card.char);
    return {
      card,
      state: missed.has(card.char)
        ? "mistake"
        : item
          ? status(item, now)
          : "new",
    };
  });
  const tiles = new Map(pool.map((tile) => [tile.card.char, tile]));
  // In the order they were picked, which is the session's.
  const list = (pick = "") =>
    [...new Set(pick)].filter((char) => tiles.has(char));
  const picked = list(view.pick);
  const chosen = new Set(picked);
  // Always from the latest picks, not those of this drawing.
  const pick = (make: (old: string[]) => string[]) => {
    change((old) => ({ pick: make(list(old.pick)).join("") }));
  };
  const toggle = (char: string) => {
    pick((old) =>
      old.includes(char) ? old.filter((one) => one !== char) : [...old, char],
    );
  };
  const add = (chars: readonly string[]) => {
    pick((old) => [...new Set([...old, ...chars])]);
  };
  const tile = (char: string) => {
    const one = tiles.get(char);
    return (
      one && (
        <CharTile
          key={char}
          tile={one}
          picked={chosen.has(char)}
          onToggle={() => {
            toggle(char);
          }}
        />
      )
    );
  };

  const waiting = pool
    .filter(({ card, state }) => due(state) && !chosen.has(card.char))
    .map(({ card }) => card.char);
  const found = search(
    pool.flatMap(({ card }) => SEARCHABLE.get(card.char) ?? []),
    query,
  ).map(({ word }) => word);
  const label = byId(level).label;
  const sample = pool[0]?.card;

  return (
    <>
      <div ref={tools} className={styles.tools}>
        <div className={styles.search}>
          <SearchField
            label="Search characters"
            placeholder="Hanzi, pinyin or meaning"
            value={query}
            onChange={type}
          />
        </div>
        {waiting.length > 0 && (
          <Button
            variant="tinted"
            onClick={() => {
              add(waiting);
              start.current?.focus();
            }}
          >
            Pick due
          </Button>
        )}
      </div>

      {level === 1 && (
        <p className={styles.note}>
          <strong>Starter 100 (shared with HSK 2)</strong> · Trace-first
          practice.
        </p>
      )}
      {found.length > 0 && <div className={styles.grid}>{found.map(tile)}</div>}
      {found.length === 0 && sample && (
        <EmptyState
          title="No characters found"
          action={
            <Button
              variant="secondary"
              onClick={() => {
                type("");
                tools.current?.querySelector("input")?.focus();
              }}
            >
              Show all {label}
            </Button>
          }
        >
          Nothing in {label} matches. Try a character ({sample.char}), pinyin (
          {sample.pinyin}) or a meaning ({sample.meaning}).
        </EmptyState>
      )}

      <Dock long={found.length > 9}>
        <div className={styles.actions}>
          {picked.length > 0 && (
            <Button
              variant="neutral"
              onClick={() => {
                pick(() => []);
                start.current?.focus();
              }}
            >
              Clear
            </Button>
          )}
          <Button
            ref={start}
            unavailable={picked.length === 0}
            onClick={() => {
              if (picked.length === 0 || left.current) return;
              left.current = true;
              void navigate(practiseAddress(picked));
            }}
          >
            {picked.length === 0
              ? "Select at least 1 character"
              : `Practise ${plural(picked.length, "character")}`}
          </Button>
        </div>
      </Dock>
    </>
  );
}

export function Choose() {
  const navigate = useNavigate();
  const profile = useProfile();
  const { view, change, reset } = useView();
  const level = profile?.hskLevel;

  return (
    <SectionBackground section="writing">
      <HubHeader
        label="写作 · xiězuò"
        title="Choose characters"
        level={level}
        highestUnlockedLevel={profile?.highestUnlockedLevel}
        backLabel="Back to Writing"
        onBack={() => {
          void navigate("/writing");
        }}
        onLevel={(next) => {
          // Another level starts afresh, as a new visit would.
          reset();
          void setLevel(next);
        }}
      />
      {level ? (
        <Picker level={level} view={view} change={change} />
      ) : (
        <Loading />
      )}
    </SectionBackground>
  );
}
