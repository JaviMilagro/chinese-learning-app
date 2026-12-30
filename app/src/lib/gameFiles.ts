// The files of the games, data/content/games/ (docs/contracts/content.md). A
// file may not be there yet: its game is then not listed. `@games` is that
// folder, or in the tests one of made-up files (vite.config.ts).

import type {
  GameSentence as Sentence,
  SentenceRule as Rule,
  ToneWord,
} from "./content-types";

type Files<T> = Record<string, () => Promise<T[]>>;

export function listFile<T>(files: Files<T>) {
  const [load] = Object.values(files);
  return {
    there: load !== undefined,
    load: load ?? (() => Promise.resolve<T[]>([])),
  };
}

// Sentences come in one file for each level, and need the lines that say why.
export function sentenceFiles(
  files: Files<Sentence>,
  rules: ReturnType<typeof listFile<Rule>>,
) {
  const upTo = (level: number) =>
    Object.entries(files).filter(([path]) => {
      const own = /hsk(\d)\.json$/.exec(path)?.[1];
      return own !== undefined && Number(own) <= level;
    });
  return {
    there: (level: number) => rules.there && upTo(level).length > 0,
    load: async (level: number) => {
      const [lines, lists] = await Promise.all([
        rules.load(),
        Promise.all(upTo(level).map(([, load]) => load())),
      ]);
      return { rules: lines, sentences: lists.flat() };
    },
  };
}

export const toneList = listFile(
  import.meta.glob<ToneWord[]>("@games/tones.json", { import: "default" }),
);

export const sentenceList = sentenceFiles(
  import.meta.glob<Sentence[]>("@games/sentences/hsk*.json", {
    import: "default",
  }),
  listFile(
    import.meta.glob<Rule[]>("@games/sentences/rules.json", {
      import: "default",
    }),
  ),
);
