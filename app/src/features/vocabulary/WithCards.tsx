import type { ReactNode } from "react";
import type { Card } from "../../lib/words";
import { Loading } from "../../ui/Loading";
import { Reload, useStale } from "../../ui/Reload";
import { useCards } from "./useCards";

// What needs the words of HSK 1 to `level`, once they are read.
export function WithCards({
  level,
  children,
}: {
  level: number;
  children: (cards: readonly Card[]) => ReactNode;
}) {
  const cards = useCards(level);
  // The app already asks for a reload when a part of it is gone: once is enough.
  const stale = useStale();
  if (cards === undefined) return <Loading />;
  if (cards === "failed")
    return stale ? null : <Reload>The words could not be loaded.</Reload>;
  return children(cards);
}
