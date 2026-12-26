// Behind the sign-in and onboarding guards. A file of its own, so that these
// screens stay out of the first download (docs/contracts/app.md, Routes).

import type { RouteObject } from "react-router";
import { Profile } from "./Profile";

export const profileRoutes: RouteObject[] = [
  { path: "/profile", element: <Profile /> },
];
