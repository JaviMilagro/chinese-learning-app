// The next level the learner cannot study yet (docs/account.md §3.4): what
// Profile names and previews. After a passed HSK 3 mock that is still HSK 4,
// whose lessons are not in the app. There is one for every learner while the
// lessons stop below the top level.

import { CONTENT_MAX_LEVEL } from "../../lib/config";
import { byId, levelState } from "../../lib/levels";

export const nextToStudy = (highest: number) =>
  byId(Math.min(highest, CONTENT_MAX_LEVEL) + 1);

// A level passed for, which waits for its lessons.
export const passKeptFor = (level: number, highest: number) =>
  level <= highest && levelState(level, highest) === "coming_later";
