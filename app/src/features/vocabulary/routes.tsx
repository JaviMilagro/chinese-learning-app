import type { RouteObject } from "react-router";
import { Hub } from "./Hub";
import { Learn } from "./Learn";

// Behind the sign-in and onboarding guards.
export const vocabularyRoutes: RouteObject[] = [
  { path: "/vocabulary", element: <Hub /> },
  { path: "/vocabulary/learn", element: <Learn /> },
];
