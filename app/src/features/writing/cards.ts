// The cards of the 250 handwriting characters (docs/contracts/content.md,
// Character card and writing).

import hsk2 from "../../../../data/content/characters/hsk2.json";
import hsk3 from "../../../../data/content/characters/hsk3.json";
import type { CharacterCard } from "../../lib/content-types";

// The content check holds the files to the schema that the type comes from.
export const cards = [...hsk2, ...hsk3] as readonly CharacterCard[];

// What `level` practises, in the order a new one is met: the lower list first.
// HSK 1 takes the list it shares with HSK 2, where its own characters come
// first (docs/writing.md §3 and §5.3).
export const cardsOf = (level: number) =>
  cards.filter((card) => card.level <= Math.max(level, 2));
