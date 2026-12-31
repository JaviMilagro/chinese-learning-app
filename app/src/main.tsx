import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { followSession } from "./data/learner";
import { createSupabase, settingProblems } from "./data/supabase";
import { writeTheme } from "./lib/theme";
import { watchForUpdate } from "./lib/update";
import "./ui/base";
import { logCrash } from "./ui/logCrash";

const root = document.getElementById("root");
if (!root) throw new Error("index.html has no #root element");

// Without settings there is no one to follow; App says what is wrong.
if (settingProblems().length === 0) followSession(createSupabase());
writeTheme(document.documentElement);

// docs/contracts/app.md, Offline start: only the build has a service worker.
// After the page has loaded, so that storing the app does not slow the start.
// A browser that refuses it, as some private windows do, works online as ever.
if (import.meta.env.PROD && "serviceWorker" in navigator)
  addEventListener("load", () => {
    const { serviceWorker } = navigator;
    void serviceWorker
      .register("/sw.js")
      .then((registration) => {
        watchForUpdate(serviceWorker, registration);
      })
      .catch(() => undefined);
  });

createRoot(root, {
  onCaughtError: logCrash,
  onRecoverableError: logCrash,
}).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
