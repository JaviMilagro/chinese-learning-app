// Browse: every word up to the learner's level, with search and topics
// (docs/vocabulary.md 5.1 and 7a). The filters are in the address, so that
// coming back keeps them.

import {
  memo,
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
  type Ref,
} from "react";
import {
  NavigationType,
  useLocation,
  useNavigate,
  useNavigationType,
  useSearchParams,
} from "react-router";
import { useReviewItems, type ReviewItem } from "../../data/functions";
import { audioUrl } from "../../lib/audio";
import { byId, rangeLabel } from "../../lib/levels";
import { plural } from "../../lib/format";
import { status } from "../../lib/srs";
import type { Card } from "../../lib/words";
import { AudioButton } from "../../ui/AudioButton";
import { Button } from "../../ui/Button";
import { EmptyState } from "../../ui/EmptyState";
import { LevelBadge } from "../../ui/LevelBadge";
import { SearchField } from "../../ui/SearchField";
import { StatusTag } from "../../ui/StatusTag";
import { WordRow } from "../../ui/WordRow";
import { filterCards, topicsOf } from "./catalog";
import { useNow } from "./useNow";
import styles from "./vocabulary.module.css";

// docs/vocabulary.md 9.3: a word forgotten this often is pointed out.
const TRICKY_LAPSES = 6;

// The row each visit of the list was left from, and how far down the screen it
// was. A distance down the page would miss: rows not drawn yet have a guessed
// height.
const leftAt = new Map<string, { id: string; top: number }>();
const ALL_TOPICS = "All topics";

const rowOf = (list: HTMLUListElement | null, id: string) =>
  Array.from(list?.children ?? []).find(
    (row) => row.getAttribute("data-word") === id,
  );

function Chips({
  label,
  options,
  value,
  onPick,
}: {
  label: string;
  options: readonly (readonly [value: string | null, text: string])[];
  value: string | null;
  onPick: (value: string | null) => void;
}) {
  return (
    <div role="group" aria-label={label} className={styles.chips}>
      {options.map(([option, text]) => (
        <button
          key={text}
          type="button"
          className={styles.chip}
          aria-pressed={option === value}
          onClick={() => {
            onPick(option);
          }}
        >
          {text}
        </button>
      ))}
    </div>
  );
}

// Drawn again only when what it shows changes: a key press leaves a thousand
// rows alone until the search has caught up.
const Rows = memo(function Rows({
  cards,
  level,
  states,
  now,
  read,
  onOpen,
  ref,
}: {
  cards: readonly Card[];
  level: number;
  states: ReadonlyMap<string, ReviewItem>;
  now: Date;
  // Until the rows are read, no word can be called new.
  read: boolean;
  onOpen: (id: string) => void;
  ref: Ref<HTMLUListElement>;
}) {
  const statusOf = (id: string) => {
    const item = states.get(id);
    return item ? status(item, now) : "new";
  };
  return (
    <ul ref={ref} className={`${String(styles.list)} ${String(styles.words)}`}>
      {cards.map((card) => (
        <li key={card.id} data-word={card.id}>
          <WordRow
            word={card.word}
            pinyin={card.pinyin}
            meanings={card.meanings}
            badge={card.level < level && <LevelBadge level={card.level} />}
            onOpen={() => {
              onOpen(card.id);
            }}
            trailing={
              <>
                {(states.get(card.id)?.lapses ?? 0) >= TRICKY_LAPSES && (
                  <span className={styles.tricky}>Tricky word</span>
                )}
                {read && <StatusTag status={statusOf(card.id)} />}
                {card.audio.word && (
                  <AudioButton
                    compact
                    src={audioUrl(card.audio.word)}
                    label={`${card.word} ${card.pinyin}`}
                  />
                )}
              </>
            }
          />
        </li>
      ))}
    </ul>
  );
});

export function Browse({
  level,
  cards,
}: {
  level: number;
  cards: readonly Card[];
}) {
  const [params, setParams] = useSearchParams();
  const items = useReviewItems("word");
  const now = useNow(items);
  const filters = useRef<HTMLDivElement>(null);
  // The box holds its own text: the router updates the address a moment later,
  // and a box bound to it drops letters as they are typed.
  const [query, setQuery] = useState(() => params.get("q") ?? "");
  const states = useMemo(
    () => new Map(items?.map((item) => [item.itemKey, item])),
    [items],
  );

  const navigate = useNavigate();
  const { key } = useLocation();
  const action = useNavigationType();
  const list = useRef<HTMLUListElement>(null);
  // After the header's focus, which scrolls to the top.
  useEffect(() => {
    const left = leftAt.get(key);
    if (action !== NavigationType.Pop || !left) return;
    const row = rowOf(list.current, left.id);
    if (!row) return;
    // The rows that come near are drawn a frame later and move this one.
    let frames = 10;
    let next = 0;
    const settle = () => {
      scrollBy(0, row.getBoundingClientRect().top - left.top);
      if (--frames > 0) next = requestAnimationFrame(settle);
    };
    settle();
    return () => {
      cancelAnimationFrame(next);
    };
  }, [action, key]);
  // Read when a row is tapped: the rows are not redrawn for a new address.
  const here = useRef({ key, navigate });
  useEffect(() => {
    here.current = { key, navigate };
  }, [key, navigate]);
  const open = useCallback((id: string) => {
    const top = rowOf(list.current, id)?.getBoundingClientRect().top ?? 0;
    leftAt.set(here.current.key, { id, top });
    void here.current.navigate(
      `/vocabulary/learn?word=${encodeURIComponent(id)}`,
    );
  }, []);
  const set = (name: string, value: string | null) => {
    setParams(
      (old) => {
        const next = new URLSearchParams(old);
        if (value) next.set(name, value);
        else next.delete(name);
        return next;
      },
      { replace: true },
    );
  };

  const all = rangeLabel(level);
  const only = level > 1 && params.get("only") === "level";
  const scope = useMemo(
    () => (only ? cards.filter((card) => card.level === level) : cards),
    [cards, level, only],
  );
  const topics = useMemo(() => topicsOf(scope), [scope]);
  const topic = topics.find((t) => t === params.get("topic")) ?? null;
  // A chosen topic may be beyond the edge of its row.
  useEffect(() => {
    const row = filters.current;
    const chip = row?.querySelector(
      '[aria-label="Filter by topic"] [aria-pressed="true"]',
    );
    if (!row || !chip || topic === null) return;
    const over =
      chip.getBoundingClientRect().right - row.getBoundingClientRect().right;
    // The row's padding keeps the focus ring whole.
    if (over > 0) row.scrollLeft += over + 5;
  }, [topic]);
  // Typing stays quick while a long list catches up.
  const deferred = useDeferredValue(query);
  const found = useMemo(
    () => filterCards(scope, { topic, query: deferred }),
    [scope, topic, deferred],
  );
  const range = only ? byId(level).label : all;
  const example = byId(level).sampleWords[0];

  return (
    <>
      <SearchField
        label="Search words"
        placeholder="Hanzi, pinyin or meaning"
        value={query}
        onChange={(value) => {
          setQuery(value);
          set("q", value);
        }}
      />
      <div ref={filters} className={styles.filters}>
        {level > 1 && (
          <Chips
            label="Filter by level"
            options={[
              [null, all],
              ["level", `${byId(level).label} only`],
            ]}
            value={only ? "level" : null}
            onPick={(value) => {
              set("only", value);
            }}
          />
        )}
        <Chips
          label="Filter by topic"
          options={[[null, ALL_TOPICS], ...topics.map((t) => [t, t] as const)]}
          value={topic}
          onPick={(value) => {
            set("topic", value);
          }}
        />
      </div>
      <div className={styles.listHead}>
        <h2>
          {range} · {topic ?? ALL_TOPICS}
        </h2>
        <span role="status">{plural(found.length, "word")}</span>
      </div>
      {found.length === 0 ? (
        <EmptyState
          title="No words found"
          action={
            <Button
              variant="secondary"
              onClick={() => {
                setQuery("");
                setParams({ tab: "browse" }, { replace: true });
                // This button goes: the focus moves to what it chose.
                filters.current
                  ?.querySelector<HTMLElement>(
                    '[aria-label="Filter by topic"] button',
                  )
                  ?.focus();
              }}
            >
              Show all {all}
            </Button>
          }
        >
          Try hanzi (<span lang="zh-CN">{example?.word}</span> {example?.pinyin}
          ), pinyin or an English meaning.
        </EmptyState>
      ) : (
        <Rows
          ref={list}
          cards={found}
          level={level}
          states={states}
          now={now}
          read={items !== undefined}
          onOpen={open}
        />
      )}
    </>
  );
}
