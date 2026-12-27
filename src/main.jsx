import React from "react";
import ReactDOM from "react-dom/client";
import "./index.css";
import "./lib/install";
import App from "./App.jsx";
import { DarkModeProvider } from "./context/DarkModeContext";
import ErrorBoundary from "./pages/ErrorBoundary";
import { startSync } from "./lib/offline/sync";
import { prepareShell } from "./lib/offline/shell";
import { myPacks } from "./lib/offline/packs";
import { isOffline } from "./lib/offline/net";
import { hasStudentSession } from "./lib/session";
ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <ErrorBoundary>
      <DarkModeProvider>
        <App />
      </DarkModeProvider>
    </ErrorBoundary>
  </React.StrictMode>,
);

// Make Bambo installable and faster on repeat visits (production only).
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {});
    // Once the page has settled, keep this version of the app on the phone so it opens without internet.
    setTimeout(async () => {
      if (!hasStudentSession() || isOffline()) return;
      const saved = (await myPacks()).length > 0;
      if (!saved && navigator.connection?.saveData) return;
      prepareShell({ everything: saved }).catch(() => {});
    }, 6000);
  });
}
startSync();
