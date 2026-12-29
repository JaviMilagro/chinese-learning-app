// The files of the games, data/content/games/ (docs/contracts/content.md). A
// file may not be there yet: its game is then not listed. `@games` is that
// folder, or in the tests one of made-up files (vite.config.ts).

import type { ToneWord } from "./content-types";

export function listFile<T>(files: Record<string, () => Promise<T[]>>) {
  const [load] = Object.values(files);
  return {
    there: load !== undefined,
    load: load ?? (() => Promise.resolve<T[]>([])),
  };
}

export const toneList = listFile(
  import.meta.glob<ToneWord[]>("@games/tones.json", { import: "default" }),
);
