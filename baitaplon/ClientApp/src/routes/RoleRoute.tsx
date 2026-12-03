import { Navigate, Outlet } from "react-router-dom";
import { useAuthStore } from "../store/authStore";

interface RoleRouteProps {
  allowedRoles: string[];
}

/**
 * Role-based route guard. Must be used inside <ProtectedRoute /> (so
 * `user` is guaranteed to exist once authenticated). Redirects to "/"
 * when the current user's roles don't intersect `allowedRoles`.
 */
export default function RoleRoute({ allowedRoles }: RoleRouteProps) {
  const user = useAuthStore((s) => s.user);
  const hasAccess = !!user && user.roles.some((role) => allowedRoles.includes(role));

  if (!hasAccess) {
    return <Navigate to="/" replace />;
  }

  return <Outlet />;
}
