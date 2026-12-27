// The topics of each level (docs/talk-to-me.md §5.2, data/content/talk/).

export interface Topic {
  id: string;
  title: string;
  hanzi: string;
  pinyin: string;
  scene: string;
  // 小雅's first line in a talk about it.
  firstMessage: Line;
}

export interface Line {
  hanzi: string;
  pinyin: string;
}

const FILES = import.meta.glob<readonly Topic[]>(
  "../../../../data/content/talk/hsk*.json",
  { import: "topics" },
);

// 小雅's first line in a free talk.
const OPENERS = import.meta.glob<Line>(
  "../../../../data/content/talk/hsk*.json",
  { import: "opener" },
);

// A question offered in a free talk.
export interface Starter extends Line {
  id: string;
  english: string;
}

const STARTERS = import.meta.glob<readonly Starter[]>(
  "../../../../data/content/talk/hsk*.json",
  { import: "starters" },
);

function fileOf<T>(files: Record<string, () => Promise<T>>, level: number) {
  const file = Object.entries(files).find(([path]) =>
    path.endsWith(`/hsk${String(level)}.json`),
  );
  return file
    ? file[1]()
    : Promise.reject(new Error(`No topics for HSK level ${String(level)}`));
}

export const topicsOf = (level: number) => fileOf(FILES, level);
export const openerOf = (level: number) => fileOf(OPENERS, level);
export const startersOf = (level: number) => fileOf(STARTERS, level);
