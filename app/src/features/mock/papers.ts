// The papers shipped with the app (docs/contracts/app.md, Mock papers).

import { loadForm } from "../../lib/mocks";
import { paperOf, type Paper } from "./paper";

// Undefined for a paper the app does not have.
export async function loadPaper(formId: string): Promise<Paper | undefined> {
  const form = await loadForm(formId);
  return form && paperOf(form);
}
