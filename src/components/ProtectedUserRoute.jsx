import { Navigate } from "react-router-dom";
import { hasStudentSession } from "../lib/session";

export default function ProtectedUserRoute({ children }) {
  if (hasStudentSession()) return children;

  // Missing, expired or damaged login: clear it and send them to log in.
  localStorage.removeItem("userToken");
  localStorage.removeItem("userInfo");
  return <Navigate to="/user-login" replace />;
}
