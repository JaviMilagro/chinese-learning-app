import { useEffect, useState, type ReactNode } from "react";
import { Loading } from "./Loading";
import { Reload, useStale } from "./Reload";

export type Loaded<T> = T | "failed" | undefined;

// What `load` reads, once. Undefined while loading; `load` keeps its identity
// until there is something else to read.
export function useLoaded<T>(load: () => Promise<T>): Loaded<T> {
  const [value, setValue] = useState<Loaded<T>>();
  useEffect(() => {
    load().then(setValue, () => {
      setValue("failed");
    });
  }, [load]);
  return value;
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
  if (value === undefined) return <Loading />;
  if (value === "failed") return stale ? null : <Reload>{failure}</Reload>;
  return children(value);
}
