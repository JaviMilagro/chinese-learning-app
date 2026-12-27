// The next level the learner cannot study yet (docs/account.md §3.4): what
// Profile names and previews. After a passed HSK 3 mock that is still HSK 4,
// whose lessons are not in the app.

import { CONTENT_MAX_LEVEL } from "../../lib/config";
import { next } from "../../lib/levels";

export const nextToStudy = (highest: number) =>
  next(Math.min(highest, CONTENT_MAX_LEVEL));
