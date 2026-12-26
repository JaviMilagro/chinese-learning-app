// Choose characters (docs/writing.md §4): pick a session by hand, from all of
// the level's characters, by shared component or by look-alike pair. The
// picks, the search and the filters are in the address, so Back returns to them.

import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import groups from "../../../../data/content/characters/groups.json";
import {
  setLevel,
  useProfile,
  useReviewItems,
  type ReviewItem,
} from "../../data/functions";
import type { CharacterCard } from "../../lib/content-types";
import { capitalize, plural } from "../../lib/format";
import { byId } from "../../lib/levels";
import { search, type SearchableWord } from "../../lib/pinyin";
import { status, type Status } from "../../lib/srs";
import { statusTone, toneVariables } from "../../lib/theme";
import { Button } from "../../ui/Button";
import { Chips } from "../../ui/Chips";
import { Dock } from "../../ui/Dock";
import { EmptyState } from "../../ui/EmptyState";
import { HubHeader } from "../../ui/HubHeader";
import { Loading } from "../../ui/Loading";
import { SearchField } from "../../ui/SearchField";
import { SectionBackground } from "../../ui/SectionBackground";
import { Sheet } from "../../ui/Sheet";
import { useNow } from "../../ui/useNow";
import { cards, cardsOf } from "./cards";
import styles from "./choose.module.css";
import { mistakes, practiseAddress } from "./session";

const { components, lookalikes } = groups;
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

const FILTERS = [
  ["due", "Due", due],
  ["mistake", "Mistakes", (state: Status) => state === "mistake"],
  ["new", "New", (state: Status) => state === "new"],
] as const;
// What the empty grid of a status says.
const NONE = { due: "due", mistake: "a mistake", new: "new" } as const;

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
  const [sheet, setSheet] = useState(false);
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

  const mode = ["components", "lookalikes"].find((m) => m === view.mode);
  const filter = FILTERS.find(([value]) => value === view.show);
  const waiting = pool
    .filter(({ card, state }) => due(state) && !chosen.has(card.char))
    .map(({ card }) => card.char);
  const found = search(
    pool
      .filter((one) => !filter || filter[2](one.state))
      .flatMap(({ card }) => SEARCHABLE.get(card.char) ?? []),
    query,
  ).map(({ word }) => word);
  const changes = Number(Boolean(mode)) + Number(Boolean(filter));
  const filterLabel =
    mode === "components"
      ? "Filter · Components"
      : mode === "lookalikes"
        ? "Filter · Look-alikes"
        : changes
          ? `Filter (${String(changes)})`
          : "Filter";
  const label = byId(level).label;
  const sample = pool[0]?.card;

  return (
    <>
      <div ref={tools} className={styles.tools}>
        {!mode && (
          <div className={styles.search}>
            <SearchField
              label="Search characters"
              placeholder="Hanzi, pinyin or meaning"
              value={query}
              onChange={type}
            />
          </div>
        )}
        <Button
          variant={changes ? "primary" : "secondary"}
          onClick={() => {
            setSheet(true);
          }}
        >
          {filterLabel}
        </Button>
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

      {!mode && level === 1 && (
        <p className={styles.note}>
          <strong>Starter 100 (shared with HSK 2)</strong> · Trace-first
          practice.
        </p>
      )}
      {!mode && found.length > 0 && (
        <div className={styles.grid}>{found.map(tile)}</div>
      )}
      {!mode && found.length === 0 && sample && (
        <EmptyState
          title="No characters found"
          action={
            <Button
              variant="secondary"
              onClick={() => {
                change(() => ({ q: "", show: "" }));
                tools.current?.querySelector("input")?.focus();
              }}
            >
              Show all {label}
            </Button>
          }
        >
          {filter ? (
            <>
              No {label} character that is {NONE[filter[0]]}
              {query ? " matches that search" : ""}.
            </>
          ) : (
            <>
              Nothing in {label} matches. Try a character ({sample.char}),
              pinyin ({sample.pinyin}) or a meaning ({sample.meaning}).
            </>
          )}
        </EmptyState>
      )}

      {mode === "components" && (
        <>
          <p className={styles.intro}>
            {label} handwriting characters by shared radical or component.
          </p>
          {components.map(({ component, name, pinyin, chars }) => {
            const own = chars.filter((char) => tiles.has(char));
            return (
              own.length > 0 && (
                <section key={component} className={styles.group}>
                  <div className={styles.head}>
                    <h2>
                      <span lang="zh-CN">{component}</span> {capitalize(name)}{" "}
                      <span className={styles.hint}>{pinyin}</span>
                    </h2>
                    {/* One character is picked by its own tile. */}
                    {own.length > 1 && (
                      <button
                        type="button"
                        className={styles.all}
                        aria-label={`Pick all ${component} ${name}`}
                        onClick={() => {
                          add(own);
                        }}
                      >
                        Pick all
                      </button>
                    )}
                  </div>
                  <div className={styles.grid}>{own.map(tile)}</div>
                </section>
              )
            );
          })}
        </>
      )}

      {mode === "lookalikes" && (
        <>
          <p className={styles.intro}>
            Compare easily confused handwriting pairs (
            <span lang="zh-CN">形近字</span> · xíngjìnzì) side by side.
          </p>
          {lookalikes.map((pair) => {
            const name = pair.join(" · ");
            return (
              pair.every((char) => tiles.has(char)) && (
                <section key={name} className={styles.group}>
                  <div className={styles.head}>
                    <h2 lang="zh-CN">{name}</h2>
                    <button
                      type="button"
                      className={styles.all}
                      aria-label={`Pick pair ${name}`}
                      onClick={() => {
                        add(pair);
                      }}
                    >
                      Pick pair
                    </button>
                  </div>
                  <div className={styles.grid}>{pair.map(tile)}</div>
                </section>
              )
            );
          })}
        </>
      )}

      <Dock long={Boolean(mode) || found.length > 9}>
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

      {sheet && (
        <Sheet
          title="Filter characters"
          onClose={() => {
            setSheet(false);
          }}
        >
          <div className={styles.option}>
            <span aria-hidden="true">Browse mode</span>
            <Chips
              label="Browse mode"
              options={[
                [null, "All chars"],
                ["components", "Components"],
                ["lookalikes", "Look-alikes"],
              ]}
              value={mode ?? null}
              onPick={(value) => {
                // A mode shows every character: no status stays pressed.
                change(() => ({ mode: value ?? "", show: "" }));
              }}
            />
          </div>
          <div className={styles.option}>
            <span aria-hidden="true">Review status</span>
            <Chips
              label="Review status"
              options={[
                [null, `All ${String(pool.length)}`],
                ...FILTERS.map(
                  ([value, text, has]) =>
                    [
                      value,
                      `${text} ${String(pool.filter((one) => has(one.state)).length)}`,
                    ] as const,
                ),
              ]}
              value={filter?.[0] ?? null}
              // A status is picked from the grid of all characters.
              onPick={(value) => {
                change(() => ({ show: value ?? "", mode: "" }));
              }}
            />
          </div>
          <ul className={styles.legend} aria-label="Status dots">
            {DOTS.map((state) => (
              <li key={state}>
                <Dot state={state} />
                {capitalize(state)}
              </li>
            ))}
          </ul>
          <div className={styles.done}>
            <Button
              variant="neutral"
              onClick={() => {
                change(() => ({ show: "", mode: "" }));
              }}
            >
              Reset
            </Button>
            <Button
              onClick={() => {
                setSheet(false);
              }}
            >
              Done
            </Button>
          </div>
        </Sheet>
      )}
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
