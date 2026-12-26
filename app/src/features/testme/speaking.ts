import { byId } from "../../lib/levels";

// HSK 1 and 2 have no speaking test (docs/test-me.md §1).
export const hasSpeakingTest = (level: number) =>
  byId(level).exam.speaking !== null;
