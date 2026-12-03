import { Navigate } from "react-router-dom";
import HomePage from "../features/home/HomePage";
import { useAuthStore } from "../store/authStore";

// "/" is the real public homepage for guests and Student accounts. For
// ADMIN/INSTRUCTOR it isn't useful — send them straight to their backoffice
// dashboard instead (same rule AppShell uses to pick layout chrome).
export default function HomeRedirect() {
  const user = useAuthStore((s) => s.user);
  const isBackoffice = user?.roles.some((r) => r === "ADMIN" || r === "INSTRUCTOR") ?? false;

  if (isBackoffice) {
    return <Navigate to="/dashboard" replace />;
  }

  return <HomePage />;
}
