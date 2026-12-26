// Saved: the words kept from Talk To Me and Test Me, by source
// (docs/vocabulary.md 5.1, 9.2 and 9.7).

import { useLocation, useNavigate, useSearchParams } from "react-router";
import { useReviewItems } from "../../data/functions";
import { audioUrl } from "../../lib/audio";
import { plural } from "../../lib/format";
import { byId } from "../../lib/levels";
import { status } from "../../lib/srs";
import { toneVariables } from "../../lib/theme";
import type { Card } from "../../lib/words";
import { AudioButton } from "../../ui/AudioButton";
import { Button } from "../../ui/Button";
import { EmptyState } from "../../ui/EmptyState";
import { LevelBadge } from "../../ui/LevelBadge";
import { Loading } from "../../ui/Loading";
import { StatusTag } from "../../ui/StatusTag";
import { WordRow } from "../../ui/WordRow";
import { Chips } from "../../ui/Chips";
import { savedWords, SOURCES, sourceOf, toStudy } from "./savedList";
import styles from "./saved.module.css";
import { useNow } from "../../ui/useNow";
import { forgetRow, useWordList } from "./useWordList";
import shared from "./vocabulary.module.css";

// Where it was saved from, in that section's colours.
function Source({ of }: { of: string }) {
  const from = SOURCES.find((s) => s.source === of);
  if (!from) return null;
  return (
    <span className={styles.tag} style={toneVariables(from.tone)}>
      From {from.label}
    </span>
  );
}

export function Saved({
  level,
  cards,
}: {
  level: number;
  // Of every level with content: a saved word may be above the learner's.
  cards: readonly Card[];
}) {
  const items = useReviewItems("word");
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const { key } = useLocation();
  const now = useNow(items);
  const { list, open } = useWordList();
  if (items === undefined) return <Loading />;
  const all = savedWords(items, level, cards, null);
  if (all.length === 0)
    return (
      <EmptyState title="No saved words yet">
        Words you save in Talk To Me or Test Me wait here to be learned.
      </EmptyState>
    );

  const source = sourceOf(params.get("source"));
  const shown = savedWords(items, level, cards, source?.id ?? null);
  const deck = toStudy(shown);
  return (
    <>
      <div className={styles.intro}>
        <strong>SAVED FROM TALK TO ME &amp; TEST ME</strong>
        <p>
          Saved words keep their own HSK badge, even above {byId(level).label},
          and start as new words.
        </p>
      </div>
      <div className={shared.filters}>
        <Chips
          label="Filter saved words by source"
          options={[
            [null, `All (${String(all.length)})`],
            ...SOURCES.map(({ id, source, label }) => {
              const count = all.filter((w) => w.item.source === source).length;
              return [id, `${label} (${String(count)})`] as const;
            }),
          ]}
          value={source?.id ?? null}
          onPick={(value) => {
            setParams(
              { tab: "saved", ...(value && { source: value }) },
              { replace: true },
            );
          }}
        />
      </div>
      {source && shown.length === 0 && (
        <EmptyState title={`Nothing saved from ${source.label}`}>
          Words you save there wait here to be learned.
        </EmptyState>
      )}
      <ul
        ref={list}
        className={`${String(shared.list)} ${String(styles.rows)}`}
      >
        {shown.map(({ item, card, word, pinyin, meanings }) => (
          <li key={item.itemKey} data-word={item.itemKey}>
            <WordRow
              word={word}
              pinyin={pinyin}
              meanings={meanings}
              onOpen={
                card &&
                (() => {
                  open(item.itemKey, "saved");
                })
              }
              badge={
                <LevelBadge level={item.level} above={item.level > level} />
              }
              tags={
                <>
                  <Source of={item.source} />
                  <StatusTag status={status(item, now)} />
                </>
              }
              trailing={
                <>
                  {card?.audio.word && (
                    <AudioButton
                      compact
                      src={audioUrl(card.audio.word)}
                      label={`${word} ${pinyin}`}
                    />
                  )}
                </>
              }
            />
          </li>
        ))}
      </ul>
      {deck.length > 0 && (
        <>
          <div className={styles.room} />
          <div className={styles.learn}>
            <Button
              onClick={() => {
                const query = new URLSearchParams({
                  from: "saved",
                  ...(source && { source: source.id }),
                });
                forgetRow(key);
                void navigate(`/vocabulary/learn?${String(query)}`);
              }}
            >
              Learn {plural(deck.length, "saved word")}
            </Button>
          </div>
        </>
      )}
    </>
  );
}
