// The papers the app ships, each known by its name, "hskN-full-1" or
// "hskN-mini-1" (docs/contracts/content.md; docs/contracts/app.md, Mock papers):
// which levels have a mock, and the reading of one.

import type { MockForm } from "./content-types";

const FILES = import.meta.glob<MockForm>("@exams/*.json", {
  import: "default",
});
const PAPERS = Object.keys(FILES);

const paperId = (path: string) =>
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

// The paper of that name, by its file's name: the rest of a key differs between
// builds. Undefined for a paper the app does not have.
export async function loadForm(
  formId: string,
  files: Record<string, () => Promise<MockForm>> = FILES,
): Promise<MockForm | undefined> {
  return Object.entries(files).find(
    ([path]) => paperId(path) === formId,
  )?.[1]();
}
