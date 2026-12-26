// A part of a screen that may come up under the finger that asked for it, such
// as the next step: once it has taken another's place, it takes no press that
// began before it could be read. A key (no click count) is not held back.

import type { ReactNode } from "react";
import { useSettled } from "../../ui/press";

export function Settled({
  swapped,
  className,
  children,
}: {
  swapped: boolean;
  className: string | undefined;
  children: ReactNode;
}) {
  const settled = useSettled();
  return (
    <div
      className={className}
      onPointerDownCapture={settled.press}
      onClickCapture={(event) => {
        if (!swapped || event.detail === 0 || settled.counts(1)) return;
        event.preventDefault();
        event.stopPropagation();
      }}
    >
      {children}
    </div>
  );
}
