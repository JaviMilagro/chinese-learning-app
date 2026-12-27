// Whether the learner asks for less motion, for what is moved by code.

import { useEffect, useState } from "react";

export const reducedMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)");

export function useReducedMotion() {
  const [reduced, setReduced] = useState(() => reducedMotion().matches);
  useEffect(() => {
    const query = reducedMotion();
    const changed = () => {
      setReduced(query.matches);
    };
    query.addEventListener("change", changed);
    return () => {
      query.removeEventListener("change", changed);
    };
  }, []);
  return reduced;
}
