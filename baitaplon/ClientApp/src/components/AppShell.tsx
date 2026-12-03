import { useAuthStore } from "../store/authStore";
import MainLayout from "./MainLayout";
import StorefrontLayout from "./StorefrontLayout";

// Single point in the route tree that decides which chrome to render: guests
// and STUDENT accounts get the public storefront site (top nav, no sider);
// ADMIN/INSTRUCTOR get the backoffice dashboard shell (MainLayout). Both
// layouts render an <Outlet/> internally, so nested routes work unchanged
// regardless of which one is picked.
export default function AppShell() {
  const user = useAuthStore((s) => s.user);
  const isBackoffice = user?.roles.some((r) => r === "ADMIN" || r === "INSTRUCTOR") ?? false;

  return isBackoffice ? <MainLayout /> : <StorefrontLayout />;
}
