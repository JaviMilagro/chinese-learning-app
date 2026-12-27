// The speaking sets the build carries, by path, each read when it is asked for.
// Apart from sets.ts so that its tests can stand in for them.

import type { SpeakingSet } from "../../lib/content-types";

export const files = import.meta.glob<SpeakingSet>("@speaking/*.json", {
  import: "default",
});
