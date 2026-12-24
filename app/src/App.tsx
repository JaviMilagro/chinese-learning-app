import { useEffect, useState } from "react";
import { BrowserRouter, useRoutes } from "react-router";
import { useUserId } from "./data/functions";
import { settingProblems } from "./data/supabase";
import { Reload } from "./Reload";
import { routes } from "./routes";

// A part of the app could not be fetched: after a new version is deployed, an
// old open page asks for files that are gone.
function useStale() {
  const [stale, setStale] = useState(false);
  useEffect(() => {
    const failed = () => {
      setStale(true);
    };
    addEventListener("vite:preloadError", failed);
    return () => {
      removeEventListener("vite:preloadError", failed);
    };
  }, []);
  return stale;
}

function Screens() {
  const problems = settingProblems();
  const screen = useRoutes(routes);
  const stale = useStale();
  return (
    // docs/contracts/app.md: a new tree for each user, so that no screen keeps
    // one learner's state for the next.
    <main key={useUserId()}>
      {stale && (
        <Reload>A part of the app could not be loaded. Reload the page.</Reload>
      )}
      {problems.length > 0 ? (
        <p role="alert">
          {problems.join(". ")}. Set this in app/.env, as app/.env.example
          shows.
        </p>
      ) : (
        screen
      )}
    </main>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <Screens />
    </BrowserRouter>
  );
}
