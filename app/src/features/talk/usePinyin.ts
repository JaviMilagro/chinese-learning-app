// The pinyin under each turn of a talk (docs/talk-to-me.md §4.2). A line of the
// content has its own; any other is asked of the server, and until it answers,
// or where it cannot, the characters stand alone.

import { useEffect, useRef, useState } from "react";
import { api } from "../../data/api";
import { hasHanzi } from "../../lib/pinyin";
import type { Turn } from "./agent";
import type { Line } from "./topics";

export function usePinyin(
  id: string | undefined,
  turns: readonly Turn[],
  shown: boolean,
  content: readonly Line[],
) {
  const [answers, setAnswers] = useState<ReadonlyMap<string, string>>(
    new Map(),
  );
  // The texts answered or on their way. One that got no answer, as past the
  // server's limit a minute, is asked again when the talk goes on.
  const asked = useRef(new Set<string>());
  useEffect(() => {
    if (!shown || !id) return;
    for (const { zh } of turns) {
      if (asked.current.has(zh) || !hasHanzi(zh)) continue;
      if (content.some((line) => line.hanzi === zh)) continue;
      asked.current.add(zh);
      api.pinyinOf(id, zh).then(
        ({ pinyin }) => {
          setAnswers((had) => new Map(had).set(zh, pinyin));
        },
        () => {
          asked.current.delete(zh);
        },
      );
    }
  }, [id, turns, shown, content]);
  const of = (zh: string) =>
    shown
      ? (content.find((line) => line.hanzi === zh)?.pinyin ?? answers.get(zh))
      : undefined;
  // `answers` changes as they arrive, for what follows the height of the list.
  return { of, answers };
}
