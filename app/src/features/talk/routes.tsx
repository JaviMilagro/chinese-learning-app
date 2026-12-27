import type { RouteObject } from "react-router";
import { Start } from "./Start";

// Behind the sign-in and onboarding guards.
export const talkRoutes: RouteObject[] = [
  { path: "/talk", element: <Start /> },
];
