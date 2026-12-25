import type { ReactNode } from "react";
import type { Card } from "../../lib/words";
import { Loading } from "../../ui/Loading";
import { Reload, useStale } from "../../ui/Reload";
import { useCards, type Loaded } from "./useCards";

// What needs something read from the words' files, once it is there.
export function WhenRead<T>({
  value,
  children,
}: {
  value: Loaded<T>;
  children: (value: T) => ReactNode;
}) {
  // The app already asks for a reload when a part of it is gone: once is enough.
  const stale = useStale();
  if (value === undefined) return <Loading />;
  if (value === "failed")
    return stale ? null : <Reload>The words could not be loaded.</Reload>;
  return children(value);
}

// What needs the words of HSK 1 to `level`.
export function WithCards({
  level,
  children,
}: {
  level: number;
  children: (cards: readonly Card[]) => ReactNode;
}) {
  return <WhenRead value={useCards(level)}>{children}</WhenRead>;
}
