import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { followSession } from "./data/learner";
import { createSupabase, settingProblems } from "./data/supabase";
import { writeTheme } from "./lib/theme";
import "./ui/base";

const root = document.getElementById("root");
if (!root) throw new Error("index.html has no #root element");

// Without settings there is no one to follow; App says what is wrong.
if (settingProblems().length === 0) followSession(createSupabase());
writeTheme(document.documentElement);

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
