// Which levels the app has a mock of: those with a paper among the files it
// ships, known by its name, "hskN-full-1" or "hskN-mini-1"
// (docs/contracts/content.md; docs/contracts/app.md, Mock papers).

// The names alone: nothing here reads a paper.
const PAPERS = Object.keys(import.meta.glob("@exams/*.json"));

export const paperId = (path: string) =>
  path.slice(path.lastIndexOf("/") + 1, -".json".length);

// The names of the level's papers, of one length where one is given.
export const paperIds = (
  level: number,
  length?: "full" | "mini",
  papers: readonly string[] = PAPERS,
) => {
  const start = `hsk${String(level)}-${length ? `${length}-` : ""}`;
  return papers.map(paperId).filter((id) => id.startsWith(start));
};

// Which of the two lengths a paper is, by its name.
export const paperLength = (id: string) =>
  id.includes("-mini-") ? "mini" : "full";

export const hasMock = (level: number, papers: readonly string[] = PAPERS) =>
  paperIds(level, undefined, papers).length > 0;
