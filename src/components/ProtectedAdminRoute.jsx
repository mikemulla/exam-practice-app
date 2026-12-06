import { Navigate } from "react-router-dom";
import { hasAdminSession } from "../lib/session";

export default function ProtectedAdminRoute({ children }) {
  if (hasAdminSession()) return children;

  // Missing, expired or damaged admin login: clear it and block the page.
  localStorage.removeItem("adminToken");
  return <Navigate to="/403" replace />;
}
