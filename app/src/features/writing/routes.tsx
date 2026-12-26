import type { RouteObject } from "react-router";
import { Hub } from "./Hub";
import { Practise } from "./Practise";

// Behind the sign-in and onboarding guards.
export const writingRoutes: RouteObject[] = [
  { path: "/writing", element: <Hub /> },
  { path: "/writing/practise", element: <Practise /> },
];
