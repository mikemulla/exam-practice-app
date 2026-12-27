import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { hasStudentSession } from "../lib/session";
import { isOffline } from "../lib/offline/net";

// Pages that need the server. Opening one without internet goes to the saved topics instead.
const NEEDS_NET = /^\/($|user-dashboard|user$|subject\/|mistakes|study-plan|pq-insights|clerking|usmle|settings|request-subject|credits|ad-free|essays\/?$|essays\/send)/;

export default function OfflineGuard() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  useEffect(() => {
    if (NEEDS_NET.test(pathname) && isOffline() && hasStudentSession()) navigate("/saved", { replace: true });
  }, [pathname, navigate]);
  return null;
}
