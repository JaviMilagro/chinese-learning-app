// The buttons under a long list, in view as the prototypes keep them
// (docs/vocabulary.md 5.1, 5.2, 5.4 and 5.6).

import type { ReactNode } from "react";
import shared from "./vocabulary.module.css";

export const Dock = ({ children }: { children: ReactNode }) => (
  <div className={shared.dock}>{children}</div>
);
