import type { RouteObject } from "react-router";
import { Onboarding } from "./Onboarding";
import { SignIn } from "./SignIn";

export const signInRoutes: RouteObject[] = [
  { path: "/sign-in", element: <SignIn /> },
];

// Behind the sign-in guard.
export const onboardingRoutes: RouteObject[] = [
  { path: "/onboarding", element: <Onboarding /> },
];
