// The papers shipped with the app (docs/contracts/app.md, Mock papers).

import type { MockForm } from "../../lib/content-types";
import { paperId } from "../../lib/mocks";
import { paperOf, type Paper } from "./paper";

const files = import.meta.glob<MockForm>("@exams/*.json", {
  import: "default",
});
// By the file's name: the rest of a key differs between builds.
const byId = new Map(
  Object.entries(files).map(([path, load]) => [paperId(path), load]),
);

// Undefined for a paper the app does not have.
export async function loadPaper(formId: string): Promise<Paper | undefined> {
  const load = byId.get(formId);
  return load && paperOf(await load());
}
