// The games that have something to play (docs/vocabulary.md 5.7): one whose
// file is not there is not listed.

import { sentenceList, toneList } from "../../lib/gameFiles";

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
] as const;

export const listedGames = (level: number) =>
  ALL.filter((game) => game.there(level));
