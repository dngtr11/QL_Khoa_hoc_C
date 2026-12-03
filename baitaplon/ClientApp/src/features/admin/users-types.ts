export type UserRole = "ADMIN" | "INSTRUCTOR" | "STUDENT";

export const USER_ROLES: UserRole[] = ["ADMIN", "INSTRUCTOR", "STUDENT"];

export const USER_ROLE_LABELS: Record<UserRole, string> = {
  ADMIN: "Quản trị viên",
  INSTRUCTOR: "Giảng viên",
  STUDENT: "Học viên",
};

export const USER_ROLE_COLORS: Record<UserRole, string> = {
  ADMIN: "red",
  INSTRUCTOR: "blue",
  STUDENT: "green",
};

// Matches com.project.coursemanagement.response.AdminUserResponse
export interface AdminUserResponse {
  id: string;
  username: string;
  email: string | null;
  fullName: string;
  roles: string[];
}

// Matches com.project.coursemanagement.request.CreateUserRequest
export interface CreateUserRequest {
  username: string;
  password: string;
  fullName: string;
  email?: string;
  role: string;
}

// Matches com.project.coursemanagement.request.UpdateUserRequest
export interface UpdateUserRequest {
  fullName: string;
  email?: string;
  role: string;
}

// Matches com.project.coursemanagement.request.ResetPasswordRequest
export interface ResetPasswordRequest {
  newPassword: string;
}

export interface AdminUsersSearchParams {
  keyword?: string;
  role?: string;
  pageNumber?: number;
  pageSize?: number;
}
