// The pinyin under each turn of a talk (docs/talk-to-me.md §4.2). A line of the
// content has its own; any other is asked of the server, and until it answers,
// or where it cannot, the characters stand alone.

import { useEffect, useRef, useState } from "react";
import { api, ApiError } from "../../data/api";
import { hasHanzi } from "../../lib/pinyin";
import { splitLine } from "./splitLine";
import type { Turn } from "./agent";
import type { Line } from "./topics";

// A line with no answer is asked for again when the talk goes on, as past the
// server's limit a minute: this often at most, and this many at a time.
const TRIES = 3;
const AGAIN_AT_ONCE = 3;

export function usePinyin(
  id: string | undefined,
  turns: readonly Turn[],
  shown: boolean,
  content: readonly Line[],
) {
  const [answers, setAnswers] = useState<ReadonlyMap<string, string>>(
    new Map(),
  );
  // How often each text got no answer. One answered, on its way or never to
  // be answered counts as done.
  const failed = useRef(new Map<string, number>());
  useEffect(() => {
    if (!shown || !id) return;
    let again = AGAIN_AT_ONCE;
    // The newest first: they are the ones in view.
    for (const turn of [...turns].reverse()) {
      const { zh } = splitLine(turn.zh);
      const times = failed.current.get(zh);
      if (times !== undefined && (times >= TRIES || again === 0)) continue;
      if (!hasHanzi(zh) || content.some((line) => line.hanzi === zh)) continue;
      if (times !== undefined) again--;
      failed.current.set(zh, TRIES);
      api.pinyinOf(id, zh).then(
        ({ pinyin }) => {
          setAnswers((had) => new Map(had).set(zh, pinyin));
        },
        (error: unknown) => {
          const never =
            error instanceof ApiError &&
            (error.code === "conflict" || error.code === "not_found");
          failed.current.set(zh, never ? TRIES : (times ?? 0) + 1);
        },
      );
    }
  }, [id, turns, shown, content]);
  const of = (said: string) => {
    if (!shown) return undefined;
    const { zh } = splitLine(said);
    return content.find((line) => line.hanzi === zh)?.pinyin ?? answers.get(zh);
  };
  // `answers` changes as they arrive, for what follows the height of the list.
  return { of, answers };
}
