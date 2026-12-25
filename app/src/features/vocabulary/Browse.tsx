// Browse: every word up to the learner's level, with search and topics
// (docs/vocabulary.md 5.1 and 7a). The filters are in the address, so that
// coming back keeps them.

import {
  memo,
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
import { Chips } from "./Chips";
import { useNow } from "./useNow";
import { useWordList } from "./useWordList";
import styles from "./vocabulary.module.css";

// Enough rows to fill a screen. The rest follow, or the list of a thousand
// takes long to show on a slow phone.
const FIRST_ROWS = 30;

// docs/vocabulary.md 9.3: a word forgotten this often is pointed out.
const TRICKY_LAPSES = 6;

const ALL_TOPICS = "All topics";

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
  const location = useLocation();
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

  const { list, open } = useWordList();
  // Coming back, every row is needed at once, to return to the one left from.
  const cameBack =
    useNavigationType() === NavigationType.Pop && location.key !== "default";
  const whole = useDeferredValue(true, cameBack);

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
          cards={whole ? found : found.slice(0, FIRST_ROWS)}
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
