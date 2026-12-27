import type { RouteObject } from "react-router";
import { Mock } from "./Mock";

// Behind the sign-in and onboarding guards, under Test Me's base.
export const mockRoutes: RouteObject[] = [
  { path: "/test/mock/:length", element: <Mock /> },
];
