import type { RouteObject } from "react-router";
import { Live } from "./Live";
import { Start } from "./Start";

// Behind the sign-in and onboarding guards.
export const talkRoutes: RouteObject[] = [
  { path: "/talk", element: <Start /> },
  { path: "/talk/live", element: <Live /> },
];
