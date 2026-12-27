// The papers shipped with the app (docs/contracts/app.md, Mock papers).

import type { MockForm } from "../../lib/content-types";
import { paperOf, type Paper } from "./paper";

const files = import.meta.glob<MockForm>("@exams/*.json", {
  import: "default",
});
// By the file's name, which is the paper's id: the rest of a key differs
// between builds.
const byId = new Map(
  Object.entries(files).map(([path, load]) => [
    path.slice(path.lastIndexOf("/") + 1, -".json".length),
    load,
  ]),
);

// Of the papers named, those of the level and length.
export const ofKind = (ids: string[], level: number, length: string) =>
  ids.filter((id) => id.startsWith(`hsk${String(level)}-${length}-`));

export const paperIds = (level: number, length: string) =>
  ofKind([...byId.keys()], level, length);

// Undefined for a paper the app does not have.
export async function loadPaper(formId: string): Promise<Paper | undefined> {
  const load = byId.get(formId);
  return load && paperOf(await load());
}
