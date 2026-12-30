// What a game's round keeps as it goes: where it is, what was missed, its end.
// And which round is on the screen.

import { useState } from "react";
import { chime } from "../../lib/chime";
import { turnOf } from "../../lib/games";

export interface RoundEnd<N> {
  // What the end says of the next round.
  line: string;
  // The next round, made ahead. Without one there was nothing to score.
  next?: N;
}

// Each item once, then those missed, once more. `Answer` is what is kept of a
// miss beside its item.
export function useRound<T, N, Answer extends object = object>(
  items: readonly T[],
) {
  const [turn, setTurn] = useState(0);
  const [misses, setMisses] = useState<readonly (Answer & { item: T })[]>([]);
  const [end, setEnd] = useState<RoundEnd<N>>();
  return {
    ...turnOf(
      items,
      misses.map((miss) => miss.item),
      turn,
    ),
    turn,
    misses,
    end,
    // The first answer to an item was wrong.
    miss: (miss: Answer & { item: T }) => {
      setMisses([...misses, miss]);
    },
    // On to the next item, or else to the end, as `finish` tells it.
    advance: (finish: () => RoundEnd<N>) => {
      scrollTo(0, 0);
      if (turn + 1 < items.length + misses.length) {
        setTurn(turn + 1);
        return;
      }
      const over = finish();
      if (over.next !== undefined) chime();
      setEnd(over);
    },
  };
}

// The round on the screen. A new one starts clean, under another `n`.
export function useRounds<R>(first: () => R) {
  const [round, setRound] = useState(() => ({ n: 0, value: first() }));
  const again = (value: R) => {
    setRound({ n: round.n + 1, value });
    scrollTo(0, 0);
  };
  return [round, again] as const;
}
