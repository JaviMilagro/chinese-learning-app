// What the screens that offer clips read: the level's clips, the learner's rows
// of them, what this device kept, and what it holds with no connection.

import { useEffect, useMemo, useState } from "react";
import { useFinishedClips, useReviewItems } from "../../data/functions";
import { prefetchClips } from "../../lib/audio";
import { clipsKept } from "../../lib/media";
import { useNow } from "../../ui/useNow";
import { useOnline } from "../../ui/useOnline";
import { clipsOfLevel, recordingsOf, type Clip } from "./clips";

// The clips that play with no connection, all their recordings on the device.
// Null with a connection, undefined while the device is looked at.
export function useStored(
  clips: readonly Clip[],
): ReadonlySet<string> | null | undefined {
  const online = useOnline();
  const [found, setFound] = useState<{
    of: readonly Clip[];
    ids: ReadonlySet<string> | null;
  }>();
  // Kept when the connection goes, until the device has been looked at: a
  // screen that is up stays as it is.
  if (online && (found?.of !== clips || found.ids !== null))
    setFound({ of: clips, ids: null });
  useEffect(() => {
    if (online) return;
    let left = false;
    void clipsKept(recordingsOf(clips))
      // A device that cannot be looked at holds nothing.
      .catch(() => new Set<string>())
      .then((kept) => {
        const whole = clips.filter((clip) =>
          recordingsOf([clip]).every((path) => kept.has(path)),
        );
        if (!left)
          setFound({ of: clips, ids: new Set(whole.map(({ id }) => id)) });
      });
    return () => {
      left = true;
    };
  }, [online, clips]);
  if (online) return null;
  return found?.of === clips ? found.ids : undefined;
}

export const useClipsOfLevel = (level: number) =>
  useMemo(() => clipsOfLevel(level), [level]);

// Undefined until all of it is read.
export function useShelf(level: number) {
  const clips = useClipsOfLevel(level);
  const rows = useReviewItems("clip");
  const finished = useFinishedClips();
  const stored = useStored(clips);
  const now = useNow(rows);
  return rows && finished && stored !== undefined
    ? { clips, rows, finished, stored, now }
    : undefined;
}

export type Shelf = NonNullable<ReturnType<typeof useShelf>>;

// Fetches recordings ahead, again only when they are others.
export function useFetchAhead(paths: readonly string[]) {
  const list = paths.join("\n");
  useEffect(() => {
    if (list) void prefetchClips(list.split("\n"));
  }, [list]);
}
