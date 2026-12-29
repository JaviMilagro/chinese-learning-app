// What every game's screen needs before a round: the learner's level, cards,
// words under way, what the device keeps of the games and the game's own file.

import { useCallback, type ReactNode } from "react";
import { Navigate } from "react-router";
import {
  useGames,
  useProfile,
  useReviewItems,
  type ReviewItem,
} from "../../data/functions";
import type { Card } from "../../lib/words";
import { useScreenHeading } from "../../ui/focus";
import { Loading } from "../../ui/Loading";
import { SectionBackground } from "../../ui/SectionBackground";
import { useLeave } from "../../ui/useLeave";
import { useLoaded, WhenRead } from "../../ui/WhenRead";
import styles from "./games.module.css";
import { WithCards } from "./WithCards";

export interface Game<T> {
  level: number;
  cards: readonly Card[];
  data: T;
  items: readonly ReviewItem[];
  kept: unknown;
  onSave: (change: (kept: unknown) => object) => void;
  onLeave: () => void;
}

export function GameShell<T>({
  there,
  load,
  children,
}: {
  // Whether there is something to play at a level.
  there: (level: number) => boolean;
  // Keeps its identity: the game's file is read once for each level.
  load: (level: number) => Promise<T>;
  children: (game: Game<T>) => ReactNode;
}) {
  const level = useProfile()?.hskLevel;
  const items = useReviewItems("word");
  const [kept, change] = useGames();
  const read = useCallback(() => load(level ?? 1), [load, level]);
  const data = useLoaded(read);
  const leave = useLeave("/vocabulary/games");

  if (level && !there(level)) return <Navigate to="/vocabulary" replace />;
  return (
    <SectionBackground section="vocabulary">
      {level && items && kept !== undefined ? (
        <WithCards key={level} level={level}>
          {(cards) => (
            <WhenRead value={data} failure="The game could not be loaded.">
              {(data) =>
                children({
                  level,
                  cards,
                  data,
                  items,
                  kept,
                  onSave: (next) => void change(next),
                  onLeave: leave,
                })
              }
            </WhenRead>
          )}
        </WithCards>
      ) : (
        <Loading />
      )}
    </SectionBackground>
  );
}

// What a screen reader is told of each new item, and where the focus goes.
export function ItemLabel({
  title,
  children,
}: {
  title: string;
  children: string;
}) {
  const heading = useScreenHeading(title);
  return (
    <h1 ref={heading} tabIndex={-1} className={styles.unseen}>
      {children}
    </h1>
  );
}
