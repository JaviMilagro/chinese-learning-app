// The games that have something to play (docs/vocabulary.md 5.7): one whose
// file is not there is not listed.

import { toneList } from "../../lib/gameFiles";

const ALL = [
  {
    id: "tones",
    path: "/vocabulary/games/tones",
    name: "Tones",
    title: "Tones",
    text: "Hear it, pick the tone",
    there: () => toneList.there,
  },
] as const;

export const listedGames = () => ALL.filter((game) => game.there());
