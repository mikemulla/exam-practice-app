import React from "react";
import ServerErrorPage from "./ServerErrorPage";

// After a new version goes live, a tab still running the old one asks for page files that no longer exist
// (each release renames them). That isn't a real error: reload once to get the new version.
const OLD_VERSION = /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|Unable to preload CSS/i;
const RELOADED_AT = "bamboReloadedForUpdate";

function isOldVersion(error) {
  return OLD_VERSION.test(String(error?.message || error || ""));
}

// Reload at most once every 30 seconds, so a page that is really missing can't loop.
function reloadOnce() {
  try {
    if (Date.now() - Number(sessionStorage.getItem(RELOADED_AT) || 0) < 30000) return false;
    sessionStorage.setItem(RELOADED_AT, String(Date.now()));
  } catch {
    return false; // storage blocked: show the error page, where "Reload page" still works
  }
  window.location.reload();
  return true;
}

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, updating: false };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, updating: isOldVersion(error) };
  }

  componentDidCatch(error, info) {
    if (isOldVersion(error) && reloadOnce()) return;
    if (this.state.updating) this.setState({ updating: false });
    console.error("App error boundary caught:", error, info);
  }

  render() {
    if (this.state.hasError) return this.state.updating ? null : <ServerErrorPage />;
    return this.props.children;
  }
}

export default ErrorBoundary;
