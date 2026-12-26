import type { ReactNode } from "react";
import type { Card } from "../../lib/words";
import { WhenRead } from "../../ui/WhenRead";
import { useCards } from "./useCards";

export const WORDS_FAILED = "The words could not be loaded.";

// What needs the words of HSK 1 to `level`.
export function WithCards({
  level,
  children,
}: {
  level: number;
  children: (cards: readonly Card[]) => ReactNode;
}) {
  return (
    <WhenRead value={useCards(level)} failure={WORDS_FAILED}>
      {children}
    </WhenRead>
  );
}
