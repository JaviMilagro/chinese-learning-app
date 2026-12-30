import type { RouteObject } from "react-router";
import { ClipScreen } from "./Clip";
import { HeardScreen } from "./Heard";
import { Hub } from "./Hub";
import { TopicScreen } from "./Topic";

// Behind the sign-in and onboarding guards.
export const listeningRoutes: RouteObject[] = [
  { path: "/listening", element: <Hub /> },
  { path: "/listening/clip", element: <ClipScreen /> },
  { path: "/listening/topic", element: <TopicScreen /> },
  { path: "/listening/heard", element: <HeardScreen /> },
];
