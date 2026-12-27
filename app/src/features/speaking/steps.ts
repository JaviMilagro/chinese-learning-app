// What a practice of three parts shows above each part's card: which of them
// this is (docs/test-me-speaking.md §1).

import { createContext, type ReactNode } from "react";

export const StepsContext = createContext<ReactNode>(null);

// The question before leaving is open over the part.
export const HeldContext = createContext(false);
