import { BrowserRouter, useRoutes } from "react-router";
import { useNoStorage } from "./data/account";
import { useUserId } from "./data/functions";
import { DeletionNotice, NoStorage, NotSaved } from "./features/account";
import { settingProblems } from "./data/supabase";
import { routes } from "./routes";
import { AudioNotice } from "./ui/AudioNotice";
import { ErrorScreen } from "./ui/ErrorScreen";
import { Reload, useStale } from "./ui/Reload";
import { UpdateNotice } from "./ui/UpdateNotice";

function Screens() {
  const problems = settingProblems();
  const screen = useRoutes(routes);
  const stale = useStale();
  const noStorage = useNoStorage();
  return (
    // docs/contracts/app.md: a new tree for each user, so that no screen keeps
    // one learner's state for the next.
    <main key={useUserId()}>
      {stale && <Reload>A part of the app could not be loaded.</Reload>}
      <NotSaved />
      <UpdateNotice />
      {problems.length > 0 ? (
        <p role="alert">
          {problems.join(". ")}. Set this in app/.env, as app/.env.example
          shows.
        </p>
      ) : noStorage ? (
        <NoStorage why={noStorage} />
      ) : (
        screen
      )}
      <AudioNotice />
      <DeletionNotice />
    </main>
  );
}

export function App() {
  return (
    <ErrorScreen>
      <BrowserRouter>
        <Screens />
      </BrowserRouter>
    </ErrorScreen>
  );
}
