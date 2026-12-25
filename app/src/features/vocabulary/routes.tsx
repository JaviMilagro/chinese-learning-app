import type { RouteObject } from "react-router";
import { Hub } from "./Hub";

// Behind the sign-in and onboarding guards.
export const vocabularyRoutes: RouteObject[] = [
  { path: "/vocabulary", element: <Hub /> },
];
