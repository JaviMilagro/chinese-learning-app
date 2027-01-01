// Joins the routes each feature exports (docs/contracts/app.md, Routes).

import {
  lazy,
  Suspense,
  useEffect,
  useState,
  type ComponentType,
  type ReactNode,
} from "react";
import {
  matchPath,
  Navigate,
  Outlet,
  useLocation,
  useRoutes,
  type RouteObject,
} from "react-router";
import {
  storeKnown,
  useProfile,
  useReviewItems,
  useUserId,
  useWordsMemory,
} from "./data/functions";
import { useSpeakingOpen } from "./data/open";
import { onboardingRoutes, signInRoutes } from "./features/account/routes";
import { Home } from "./Home";
import { Loading } from "./ui/Loading";

function Inside({ routes }: { routes: RouteObject[] }) {
  return useRoutes(routes);
}

// A section's screens are fetched when one is first opened, so the first
// download does not grow with each section. Its paths all start with `base`.
function section(
  base: string,
  load: () => Promise<RouteObject[]>,
): RouteObject {
  // Screens that cannot be fetched are a crash: ui/ErrorScreen takes over.
  const Screens = lazy<ComponentType>(() =>
    load().then((routes) => {
      const inside: RouteObject[] = [
        ...routes.map((route) => ({
          ...route,
          path: route.path?.slice(base.length) || "/",
        })),
        { path: "*", element: <Navigate to="/" replace /> },
      ];
      return { default: () => <Inside routes={inside} /> };
    }),
  );
  return {
    path: `${base}/*`,
    element: (
      <Suspense key={base} fallback={<Loading />}>
        <Screens />
      </Suspense>
    ),
  };
}

// HSK Speaking's screen, where it can be used; its tab says why otherwise.
function SpeakingOpen({ screen }: { screen: ReactNode }) {
  const open = useSpeakingOpen(useProfile()?.hskLevel);
  if (open === undefined) return <Loading />;
  return open ? screen : <Navigate to="/test?tab=speaking" replace />;
}

// One entry for each section. App core adds it: features never edit this file.
const sections = [
  section("/profile", async () => {
    const feature = await import("./features/account/profileRoutes");
    return feature.profileRoutes;
  }),
  section("/vocabulary", async () => {
    const feature = await import("./features/vocabulary/routes");
    return feature.vocabularyRoutes;
  }),
  section("/writing", async () => {
    const feature = await import("./features/writing/routes");
    return feature.writingRoutes;
  }),
  section("/listening", async () => {
    const feature = await import("./features/listening/routes");
    return feature.listeningRoutes;
  }),
  section("/talk", async () => {
    const feature = await import("./features/talk/routes");
    return feature.talkRoutes;
  }),
  section("/test", async () => {
    const feature = await import("./features/testme/routes");
    const { mockRoutes, MockTab } = await import("./features/mock/routes");
    const { SpeakingTab, SpeakingScreen } =
      await import("./features/speaking/routes");
    const { SpeakingLater } = feature;
    const Speaking = ({ level }: { level: number }) => (
      <SpeakingTab level={level} later={<SpeakingLater level={level} />} />
    );
    return [
      ...feature.testmeRoutes({ Mock: MockTab, Speaking }),
      ...mockRoutes,
      {
        path: "/test/speaking",
        element: <SpeakingOpen screen={<SpeakingScreen />} />,
      },
    ];
  }),
];

// Everything but sign-in needs a learner.
function SignedIn() {
  return useUserId() === null ? <Navigate to="/sign-in" replace /> : <Outlet />;
}

// A screen of "Words I know" left unstored, as when the app was closed on it,
// is stored as the app starts, on any route but its own: opened or reloaded
// there, it keeps Undo, and leaving stores it. No screen shows while the store
// waits, so that no game asks its words first.
function KnownStored() {
  const items = useReviewItems("word");
  const memory = useWordsMemory();
  const read = !!items && !!memory;
  const { pathname } = useLocation();
  // Decided by the address the app starts at.
  const [done, setDone] = useState(
    () => matchPath("/vocabulary/known", pathname) !== null,
  );
  useEffect(() => {
    if (!read || done) return;
    // A failure is said by the app, and does not hold the screens.
    void storeKnown()
      .catch(() => undefined)
      .finally(() => {
        setDone(true);
      });
  }, [read, done]);
  return !done && read && memory.pending ? <Loading /> : <Outlet />;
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
        children: [
          {
            element: <KnownStored />,
            children: [{ path: "/", element: <Home /> }, ...sections],
          },
        ],
      },
    ],
  },
  { path: "*", element: <Navigate to="/" replace /> },
];
