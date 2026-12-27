// The topics of each level (docs/talk-to-me.md §5.2, data/content/talk/).

export interface Topic {
  id: string;
  title: string;
  hanzi: string;
  pinyin: string;
  scene: string;
}

const FILES = import.meta.glob<readonly Topic[]>(
  "../../../../data/content/talk/hsk*.json",
  { import: "topics" },
);

export function topicsOf(level: number): Promise<readonly Topic[]> {
  const file = Object.entries(FILES).find(([path]) =>
    path.endsWith(`/hsk${String(level)}.json`),
  );
  return file
    ? file[1]()
    : Promise.reject(new Error(`No topics for HSK level ${String(level)}`));
}
