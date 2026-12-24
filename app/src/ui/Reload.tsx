import { useEffect, useState, type ReactNode } from "react";

// A part of the app could not be fetched: after a new version is deployed, an
// old open page asks for files that are gone.
export function useStale() {
  const [stale, setStale] = useState(false);
  useEffect(() => {
    const failed = () => {
      setStale(true);
    };
    addEventListener("vite:preloadError", failed);
    return () => {
      removeEventListener("vite:preloadError", failed);
    };
  }, []);
  return stale;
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
