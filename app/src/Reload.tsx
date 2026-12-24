import type { ReactNode } from "react";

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
