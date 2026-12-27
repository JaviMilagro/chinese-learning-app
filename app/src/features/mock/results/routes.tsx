import type { RouteObject } from "react-router";
import { Review } from "../review/Review";
import { Writing } from "../review/Writing";
import { MockResults } from "./MockResults";

// Behind the sign-in and onboarding guards, with the mock's own routes.
export const mockResultRoutes: RouteObject[] = [
  { path: "/test/mock/results/:id", element: <MockResults /> },
  { path: "/test/mock/results/:id/review", element: <Review /> },
  { path: "/test/mock/results/:id/writing", element: <Writing /> },
];
