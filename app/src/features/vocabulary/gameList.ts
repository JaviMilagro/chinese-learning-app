// The games that have something to play (docs/vocabulary.md 5.7): one whose
// file is not there is not listed.

import { CONTENT_MAX_LEVEL } from "../../lib/config";
import { sentenceList, toneList } from "../../lib/gameFiles";

// Whether there are word cards to make a game from.
export const cardsThere = (level: number) => level <= CONTENT_MAX_LEVEL;

const ALL = [
  {
    id: "sentences",
    path: "/vocabulary/games/sentences",
    name: "Sentences",
    title: "Build the sentence",
    text: "Word order",
    there: (level: number) => sentenceList.there(level),
  },
  {
    id: "tones",
    path: "/vocabulary/games/tones",
    name: "Tones",
    title: "Tones",
    text: "Hear it, pick the tone",
    there: () => toneList.there,
  },
  // These two are made from the word cards.
  {
    id: "bubbles",
    path: "/vocabulary/games/bubbles",
    name: "Bubbles",
    title: "Bubbles",
    text: "Hear it, catch it",
    there: cardsThere,
  },
  {
    id: "pairs",
    path: "/vocabulary/games/pairs",
    name: "Pairs",
    title: "Pairs",
    text: "Word and meaning",
    there: cardsThere,
  },
] as const;

export const listedGames = (level: number) =>
  ALL.filter((game) => game.there(level));
