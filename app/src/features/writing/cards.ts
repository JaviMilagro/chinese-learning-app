// The cards of the 250 handwriting characters (docs/contracts/content.md,
// Character card and writing).

import hsk2 from "../../../../data/content/characters/hsk2.json";
import hsk3 from "../../../../data/content/characters/hsk3.json";
import { listOf } from "../../lib/characters";
import type { CharacterCard } from "../../lib/content-types";

// The content check holds the files to the schema that the type comes from.
export const cards = [...hsk2, ...hsk3] as readonly CharacterCard[];

// What `level` practises, in the order a new one is met: its own list first,
// then the lower ones. In the list of HSK 1 and 2, the characters of HSK 1 words
// come first, as in the file (docs/writing.md §5.3).
export const cardsOf = (level: number) =>
  cards
    .filter((card) => card.level <= listOf(level))
    .sort((a, b) => b.level - a.level);
