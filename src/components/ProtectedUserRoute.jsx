import { Navigate, useLocation } from "react-router-dom";
import { hasStudentSession } from "../lib/session";
import { setAfterLogin } from "../lib/invites";

export default function ProtectedUserRoute({ children }) {
  const location = useLocation();
  if (hasStudentSession()) return children;

  // Missing, expired or damaged login: clear it and send them to log in.
  // Opening a classmate's challenge comes back to it after logging in.
  localStorage.removeItem("userToken");
  localStorage.removeItem("userInfo");
  setAfterLogin(location.pathname);
  return <Navigate to="/user-login" replace />;
}
