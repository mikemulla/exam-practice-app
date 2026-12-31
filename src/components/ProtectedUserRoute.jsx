import { Navigate, useLocation } from "react-router-dom";
import { hasStudentSession } from "../lib/session";
import { setAfterLogin } from "../lib/invites";
import { RECAP_FLAG } from "../recap/flag";

export default function ProtectedUserRoute({ children }) {
  const location = useLocation();
  if (hasStudentSession()) return children;

  // Missing, expired or damaged login: clear it and send them to log in.
  // Opening a classmate's challenge comes back to it after logging in.
  localStorage.removeItem("userToken");
  localStorage.removeItem("userInfo");
  setAfterLogin(location.pathname);
  // "Save or share my pass" in the New Year email: still opens the recap after they log in.
  if (new URLSearchParams(location.search).has("recap")) {
    try { sessionStorage.setItem(RECAP_FLAG, "1"); } catch { /* the button on the dashboard still opens it */ }
  }
  return <Navigate to="/user-login" replace />;
}
