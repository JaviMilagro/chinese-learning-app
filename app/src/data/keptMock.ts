// The kept copy of the mock under way, with the paper it names, and whether it
// was handed in: one already in the outbox, or scored, is none under way. A file
// of its own, on the two hooks of ./functions, for the Mock tab and Profile.

import { useExamSession, useMockResult } from "./functions";

export function useKeptMock() {
  const [kept, save] = useExamSession();
  const stored = kept as
    { formId?: unknown; resultId?: unknown } | null | undefined;
  const handedIn = useMockResult(
    typeof stored?.resultId === "string" ? stored.resultId : "",
  );
  return {
    kept,
    save,
    formId: typeof stored?.formId === "string" ? stored.formId : undefined,
    handedIn: Boolean(handedIn),
  };
}
