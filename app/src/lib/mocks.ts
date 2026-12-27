// Which levels the app has a mock of: those with a paper among the files it
// ships, known by its name, "hskN-full-1" or "hskN-mini-1"
// (docs/contracts/content.md; docs/contracts/app.md, Mock papers).

// The names alone: nothing here reads a paper.
const PAPERS = Object.keys(import.meta.glob("@exams/*.json"));

export const hasMock = (level: number, papers: readonly string[] = PAPERS) =>
  papers.some((path) =>
    path.slice(path.lastIndexOf("/") + 1).startsWith(`hsk${String(level)}-`),
  );
