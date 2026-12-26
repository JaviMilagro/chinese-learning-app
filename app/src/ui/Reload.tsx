import { useSyncExternalStore, type ReactNode } from "react";

// A part of the app could not be fetched: after a new version is deployed, an
// old open page asks for files that are gone. Remembered, so that what appears
// after the failure knows of it too.
let gone = false;
const listeners = new Set<() => void>();
addEventListener("vite:preloadError", () => {
  gone = true;
  for (const tell of listeners) tell();
});
const subscribe = (tell: () => void) => {
  listeners.add(tell);
  return () => {
    listeners.delete(tell);
  };
};

export function useStale() {
  return useSyncExternalStore(subscribe, () => gone);
}

// What went wrong, and the way out of it.
export function Reload({ children }: { children: ReactNode }) {
  return (
    <div role="alert">
      <p>{children}</p>
      <button
        type="button"
        onClick={() => {
          location.reload();
        }}
      >
        Reload
      </button>
    </div>
  );
}
