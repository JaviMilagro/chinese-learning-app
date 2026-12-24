import { useUserId } from "./data/functions";
import { settingProblems } from "./data/supabase";

export function App() {
  const problems = settingProblems();
  return (
    // docs/contracts/app.md: a new tree for each user, so that no screen keeps
    // one learner's state for the next.
    <main key={useUserId()}>
      <h1>Chinese Learning App</h1>
      <p>The app is being built.</p>
      {problems.length > 0 && (
        <p role="alert">
          {problems.join(". ")}. Set this in app/.env, as app/.env.example
          shows.
        </p>
      )}
    </main>
  );
}
