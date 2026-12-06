// Top bar for the anatomy pages: the student menu when signed in, the public menu otherwise.
import { useState } from "react";
import StudentHeader from "../components/StudentHeader";
import PublicNavbar from "../components/PublicNavbar";
import { hasStudentSession } from "../lib/session";

export default function AnatomyTopBar() {
  const [signedIn] = useState(hasStudentSession);
  return signedIn ? <StudentHeader active="anatomy" /> : <PublicNavbar />;
}
