import { createBrowserRouter } from "react-router-dom";
import AppShell from "../components/AppShell";
import DashboardPage from "../features/dashboard/DashboardPage";
import CoursesListPage from "../features/courses/CoursesListPage";
import CourseDetailPage from "../features/courses/CourseDetailPage";
import MyCoursesPage from "../features/courses/MyCoursesPage";
import CourseFormPage from "../features/courses/CourseFormPage";
import CourseContentPage from "../features/courses/CourseContentPage";
import CategoriesAdminPage from "../features/admin/CategoriesAdminPage";
import CourseModerationPage from "../features/admin/CourseModerationPage";
import UsersAdminPage from "../features/admin/UsersAdminPage";
import WithdrawalsAdminPage from "../features/admin/WithdrawalsAdminPage";
import OrdersAdminPage from "../features/admin/OrdersAdminPage";
import WalletPage from "../features/wallet/WalletPage";
import CourseStudentsPage from "../features/courses/CourseStudentsPage";
import CartPage from "../features/orders/CartPage";
import OrdersListPage from "../features/orders/OrdersListPage";
import OrderDetailPage from "../features/orders/OrderDetailPage";
import MyLearningPage from "../features/learning/MyLearningPage";
import CourseLearnPage from "../features/learning/CourseLearnPage";
import QuizEditorPage from "../features/quizzes/QuizEditorPage";
import QuizAttemptPage from "../features/quizzes/QuizAttemptPage";
import ProfilePage from "../features/profile/ProfilePage";
import LoginPage from "../features/auth/LoginPage";
import RegisterPage from "../features/auth/RegisterPage";
import ForgotPasswordPage from "../features/auth/ForgotPasswordPage";
import ResetPasswordPage from "../features/auth/ResetPasswordPage";
import InstructorApplicationPage from "../features/auth/InstructorApplicationPage";
import ProtectedRoute from "./ProtectedRoute";
import RoleRoute from "./RoleRoute";
import HomeRedirect from "./HomeRedirect";
import NotFoundPage from "./NotFoundPage";

export const router = createBrowserRouter([
  { path: "/login", element: <LoginPage /> },
  { path: "/register", element: <RegisterPage /> },
  { path: "/forgot-password", element: <ForgotPasswordPage /> },
  { path: "/reset-password", element: <ResetPasswordPage /> },
  { path: "/become-instructor", element: <InstructorApplicationPage /> },
  // Full-screen "theater/exam mode" for actually watching a course or taking
  // a quiz — deliberately outside AppShell/StorefrontLayout so neither gets
  // the normal site chrome (top nav, footer, centered container). Both pages
  // render their own minimal dark top bar instead, same idea as
  // F8.edu.vn's course player / a distraction-free exam screen.
  {
    element: <ProtectedRoute />,
    children: [
      { path: "/learning/:courseId", element: <CourseLearnPage /> },
      { path: "/learning/quizzes/:quizId", element: <QuizAttemptPage /> },
    ],
  },
  {
    element: <AppShell />,
    children: [
      // Public — viewable without an account, matches the backend's public GET endpoints.
      { path: "/", element: <HomeRedirect /> },
      { path: "/courses", element: <CoursesListPage /> },
      { path: "/courses/:id", element: <CourseDetailPage /> },
      {
        element: <ProtectedRoute />,
        children: [
          { path: "/dashboard", element: <DashboardPage /> },
          { path: "/cart", element: <CartPage /> },
          { path: "/orders", element: <OrdersListPage /> },
          { path: "/orders/:id", element: <OrderDetailPage /> },
          { path: "/learning", element: <MyLearningPage /> },
          { path: "/profile", element: <ProfilePage /> },
          {
            element: <RoleRoute allowedRoles={["ADMIN"]} />,
            children: [
              { path: "/admin/categories", element: <CategoriesAdminPage /> },
              { path: "/admin/courses", element: <CourseModerationPage /> },
              { path: "/admin/users", element: <UsersAdminPage /> },
              { path: "/admin/withdrawals", element: <WithdrawalsAdminPage /> },
              { path: "/admin/orders", element: <OrdersAdminPage /> },
              { path: "/admin/all-courses", element: <MyCoursesPage adminMode /> },
            ],
          },
          {
            element: <RoleRoute allowedRoles={["INSTRUCTOR"]} />,
            children: [
              { path: "/my-courses", element: <MyCoursesPage /> },
              { path: "/courses/new", element: <CourseFormPage /> },
              { path: "/wallet", element: <WalletPage /> },
            ],
          },
          {
            element: <RoleRoute allowedRoles={["INSTRUCTOR", "ADMIN"]} />,
            children: [
              { path: "/courses/:id/edit", element: <CourseFormPage /> },
              { path: "/courses/:id/content", element: <CourseContentPage /> },
              { path: "/lessons/:lessonId/quiz", element: <QuizEditorPage /> },
              { path: "/courses/:id/students", element: <CourseStudentsPage /> },
            ],
          },
        ],
      },
    ],
  },
  {
    path: "*",
    element: <NotFoundPage />,
  },
], { basename: "/app" });
