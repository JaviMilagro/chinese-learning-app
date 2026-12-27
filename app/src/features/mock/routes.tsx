import type { RouteObject } from "react-router";
import { Mock } from "./Mock";
import { mockResultRoutes } from "./results/routes";

export { MockTab } from "./MockTab";

// Behind the sign-in and onboarding guards, under Test Me's base.
export const mockRoutes: RouteObject[] = [
  { path: "/test/mock/:length", element: <Mock /> },
  ...mockResultRoutes,
];
