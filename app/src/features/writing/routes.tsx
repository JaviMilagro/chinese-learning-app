import type { RouteObject } from "react-router";
import { Choose } from "./Choose";
import { Hub } from "./Hub";
import { Practise } from "./Practise";
import { Review } from "./Review";
import { Sentences } from "./Sentences";

// Behind the sign-in and onboarding guards.
export const writingRoutes: RouteObject[] = [
  { path: "/writing", element: <Hub /> },
  { path: "/writing/choose", element: <Choose /> },
  { path: "/writing/practise", element: <Practise /> },
  { path: "/writing/review", element: <Review /> },
  { path: "/writing/sentences", element: <Sentences /> },
];
