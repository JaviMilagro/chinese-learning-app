// The sets shipped with the app (docs/contracts/app.md, Mock papers and
// speaking sets): a set is known by its file name, "<hsk level>-<n>".

import { useEffect, useState } from "react";
import type { SpeakingSet } from "../../lib/content-types";

const files = import.meta.glob<SpeakingSet>("@speaking/*.json", {
  import: "default",
});

const fileOf = (level: number) =>
  Object.entries(files).find(([path]) =>
    path
      .split("/")
      .pop()
      ?.startsWith(`hsk${String(level)}-`),
  )?.[1];

export const hasSet = (level: number) => fileOf(level) !== undefined;

// The set of a level that has one: undefined while it is read, null when it
// could not be.
export function useSet(level: number) {
  const [read, setRead] = useState<SpeakingSet | null>();
  useEffect(() => {
    void fileOf(level)?.().then(setRead, () => {
      setRead(null);
    });
  }, [level]);
  return read;
}
