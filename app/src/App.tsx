import { missingSettings } from "./data/supabase";

export function App() {
  const missing = missingSettings();
  return (
    <main>
      <h1>Chinese Learning App</h1>
      <p>The app is being built.</p>
      {missing.length > 0 && (
        <p role="alert">
          Missing settings: {missing.join(", ")}. Add them to app/.env, as
          app/.env.example shows.
        </p>
      )}
    </main>
  );
}
