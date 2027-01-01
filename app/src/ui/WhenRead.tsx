import { useEffect, useState, type ReactNode } from "react";
import { useNeverShown } from "../lib/update";
import { Loading } from "./Loading";
import { Reload, useStale } from "./Reload";

export type Loaded<T> = T | "failed" | undefined;

// What `load` reads, once. Undefined while loading; `load` keeps its identity
// until there is something else to read. An answer to an earlier `load` that
// comes late is dropped.
export function useLoaded<T>(load: () => Promise<T>): Loaded<T> {
  const [read, setRead] = useState<{
    of: () => Promise<T>;
    value: Loaded<T>;
  }>();
  useEffect(() => {
    let late = false;
    const keep = (value: Loaded<T>) => {
      if (!late) setRead({ of: load, value });
    };
    load().then(keep, () => {
      keep("failed");
    });
    return () => {
      late = true;
    };
  }, [load]);
  // What another `load` read is not this one's.
  return read?.of === load ? read.value : undefined;
}

// What needs something read from a file, once it is there.
export function WhenRead<T>({
  value,
  failure,
  children,
}: {
  value: Loaded<T>;
  // What is said when it cannot be read, beside the button that reloads.
  failure: string;
  children: (value: T) => ReactNode;
}) {
  // The app already asks for a reload when a part of it is gone: once is enough.
  const stale = useStale();
  useNeverShown(value === "failed");
  if (value === undefined) return <Loading />;
  if (value === "failed") return stale ? null : <Reload>{failure}</Reload>;
  return children(value);
}
