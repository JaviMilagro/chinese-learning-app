import type { RouteObject } from "react-router";
import { Hub, type Tabs } from "./Hub";
import { Quiz } from "./Quiz";

export { ComingLater, SpeakingLater } from "./ComingLater";

// Behind the sign-in and onboarding guards. The Mock and Speaking tabs belong
// to other features, which this one may not import: the app passes them in
// (docs/contracts/app.md, Routes).
export const testmeRoutes = (tabs: Tabs): RouteObject[] => [
  { path: "/test", element: <Hub tabs={tabs} /> },
  { path: "/test/quiz", element: <Quiz /> },
];
