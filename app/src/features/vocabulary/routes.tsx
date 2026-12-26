import type { RouteObject } from "react-router";
import { Hub } from "./Hub";
import { Learn } from "./Learn";
import { Quiz } from "./Quiz";
import { Review } from "./Review";

// Behind the sign-in and onboarding guards.
export const vocabularyRoutes: RouteObject[] = [
  { path: "/vocabulary", element: <Hub /> },
  { path: "/vocabulary/learn", element: <Learn /> },
  { path: "/vocabulary/quiz", element: <Quiz /> },
  { path: "/vocabulary/review", element: <Review /> },
];
