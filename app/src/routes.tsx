// Joins the routes each feature exports (docs/contracts/app.md, Routes).

import { Navigate, Outlet, type RouteObject } from "react-router";
import { useProfile, useUserId } from "./data/functions";
import { onboardingRoutes, signInRoutes } from "./features/account/routes";
import { vocabularyRoutes } from "./features/vocabulary/routes";
import { Home } from "./Home";

// Everything but sign-in needs a learner.
function SignedIn() {
  return useUserId() === null ? <Navigate to="/sign-in" replace /> : <Outlet />;
}

// The database refuses reviews before onboarding. While the profile is not yet
// read, nobody is sent away.
function Onboarded() {
  const profile = useProfile();
  return profile === null || profile?.onboarded === false ? (
    <Navigate to="/onboarding" replace />
  ) : (
    <Outlet />
  );
}

export const routes: RouteObject[] = [
  ...signInRoutes,
  {
    element: <SignedIn />,
    children: [
      ...onboardingRoutes,
      {
        element: <Onboarded />,
        children: [{ path: "/", element: <Home /> }, ...vocabularyRoutes],
      },
    ],
  },
  { path: "*", element: <Navigate to="/" replace /> },
];
