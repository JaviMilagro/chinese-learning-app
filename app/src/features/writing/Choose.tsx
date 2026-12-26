// Choose characters (docs/writing.md §4): pick a session by hand, from all of
// the level's characters, by shared component or by look-alike pair. The
// picks, the search and the filters are in the address, so Back returns to them.

import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import groups from "../../../../data/content/characters/groups.json";
import {
  useProfile,
  useReviewItems,
  type ReviewItem,
} from "../../data/functions";
import type { CharacterCard } from "../../lib/content-types";
import { capitalize, plural } from "../../lib/format";
import { byId } from "../../lib/levels";
import { matches, ranking } from "../../lib/pinyin";
import { status, type Status } from "../../lib/srs";
import { statusTone, toneVariables } from "../../lib/theme";
import { Button } from "../../ui/Button";
import { Chips } from "../../ui/Chips";
import { EmptyState } from "../../ui/EmptyState";
import { Loading } from "../../ui/Loading";
import { ScreenHeader } from "../../ui/ScreenHeader";
import { SearchField } from "../../ui/SearchField";
import { SectionBackground } from "../../ui/SectionBackground";
import { Sheet } from "../../ui/Sheet";
import { useNow } from "../../ui/useNow";
import { cardsOf } from "./cards";
import styles from "./choose.module.css";
import { practiseAddress } from "./session";
import { useLevelPicker } from "./useLevelPicker";

const { components, lookalikes } = groups;
// The statuses a tile marks with a dot.
const DOTS = ["mistake", "due", "mastered"] as const;
// Read out; a mistake is due as well, and says the stronger one.
const SPOKEN: Record<Status, string> = {
  new: "new",
  learning: "learning",
  due: "due for review",
  mistake: "mistake",
  mastered: "mastered",
};

const due = (state: Status) => state === "due" || state === "mistake";
const FILTERS = [
  ["due", "Due", due],
  ["mistake", "Mistakes", (state: Status) => state === "mistake"],
  ["new", "New", (state: Status) => state === "new"],
] as const;

type Tile = { card: CharacterCard; state: Status };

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
      {(DOTS as readonly Status[]).includes(state) && (
        <span
          className={styles.dot}
          style={toneVariables(statusTone[state])}
          aria-hidden="true"
        />
      )}
      <span className={styles.char} lang="zh-CN">
        {card.char}
      </span>
      <span className={styles.pinyin}>{card.pinyin}</span>
      <span className={styles.meaning}>{card.meaning}</span>
    </button>
  );
}

function Picker({ level }: { level: number }) {
  const items = useReviewItems("character");
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  // The box holds its own text: the router updates the address a moment later,
  // and a box bound to it drops letters as they are typed.
  const [query, setQuery] = useState(() => params.get("q") ?? "");
  const [sheet, setSheet] = useState(false);
  const now = useNow(items);
  if (items === undefined) return <Loading />;

  const set = (changes: Record<string, string | null>) => {
    setParams(
      (old) => {
        const next = new URLSearchParams(old);
        for (const [name, value] of Object.entries(changes)) {
          if (value) next.set(name, value);
          else next.delete(name);
        }
        return next;
      },
      { replace: true },
    );
  };
  const search = (value: string) => {
    setQuery(value);
    set({ q: value });
  };

  const stored = new Map<string, ReviewItem>(
    items.map((item) => [item.itemKey, item]),
  );
  const pool: Tile[] = cardsOf(level).map((card) => {
    const item = stored.get(card.char);
    return { card, state: item ? status(item, now) : "new" };
  });
  const tiles = new Map(pool.map((tile) => [tile.card.char, tile]));
  // In the order they were picked, which is the session's.
  const picked = [...new Set(params.get("pick") ?? "")].filter((char) =>
    tiles.has(char),
  );
  const chosen = new Set(picked);
  const pick = (chars: readonly string[]) => {
    set({ pick: chars.join("") });
  };
  const toggle = (char: string) => {
    pick(
      chosen.has(char)
        ? picked.filter((one) => one !== char)
        : [...picked, char],
    );
  };
  const add = (chars: readonly string[]) => {
    pick([...new Set([...picked, ...chars])]);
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

  const mode = ["components", "lookalikes"].find(
    (m) => m === params.get("mode"),
  );
  const filter = FILTERS.find(([value]) => value === params.get("show"));
  const waiting = pool
    .filter(({ card, state }) => due(state) && !chosen.has(card.char))
    .map(({ card }) => card.char);
  const rank = ranking(query);
  const searchable = ({ card }: Tile) => ({
    word: card.char,
    pinyin: card.pinyin,
    meanings: [card.meaning],
  });
  const found = pool
    .filter(
      (one) =>
        (!filter || filter[2](one.state)) && matches(query, searchable(one)),
    )
    .toSorted((a, b) => rank(searchable(a)) - rank(searchable(b)));
  const label = byId(level).label;
  const changes = Number(Boolean(mode)) + Number(Boolean(filter));
  const filterLabel =
    mode === "components"
      ? "Filter · Components"
      : mode === "lookalikes"
        ? "Filter · Look-alikes"
        : changes
          ? `Filter (${String(changes)})`
          : "Filter";
  const sample = pool[0]?.card;

  return (
    <>
      <div className={styles.tools}>
        {!mode && (
          <div className={styles.search}>
            <SearchField
              label="Search characters"
              placeholder="Hanzi, pinyin or meaning"
              value={query}
              onChange={search}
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
        <div className={styles.grid}>
          {found.map(({ card }) => tile(card.char))}
        </div>
      )}
      {!mode && found.length === 0 && sample && (
        <EmptyState
          title="No characters found"
          action={
            <Button
              variant="secondary"
              onClick={() => {
                setQuery("");
                set({ q: null, show: null });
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

      <div className={styles.dock}>
        {picked.length > 0 && (
          <Button
            variant="neutral"
            onClick={() => {
              pick([]);
            }}
          >
            Clear
          </Button>
        )}
        <Button
          disabled={picked.length === 0}
          onClick={(clicks) => {
            // A second click would open the session twice.
            if (clicks < 2) void navigate(practiseAddress(picked));
          }}
        >
          {picked.length === 0
            ? "Select at least 1 character"
            : `Practise ${plural(picked.length, "character")}`}
        </Button>
      </div>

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
                set({ mode: value });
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
                set({ show: value, mode: null });
              }}
            />
          </div>
          <ul className={styles.legend} aria-label="Status dots">
            {DOTS.map((state) => (
              <li key={state}>
                <span
                  className={styles.dot}
                  style={toneVariables(statusTone[state])}
                  aria-hidden="true"
                />
                {capitalize(state)}
              </li>
            ))}
          </ul>
          <div className={styles.done}>
            <Button
              variant="neutral"
              onClick={() => {
                set({ show: null, mode: null });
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
  const [, setParams] = useSearchParams();
  // Another level starts afresh, as a new visit would.
  const { level, picker, notice } = useLevelPicker(useProfile(), () => {
    setParams({}, { replace: true });
  });

  return (
    <SectionBackground section="writing">
      <ScreenHeader
        backLabel="Back to Writing"
        onBack={() => {
          void navigate("/writing");
        }}
        label="写作 · xiězuò"
        title="Choose characters"
        trailing={picker}
      />
      {notice}
      {level ? <Picker key={level} level={level} /> : <Loading />}
    </SectionBackground>
  );
}
