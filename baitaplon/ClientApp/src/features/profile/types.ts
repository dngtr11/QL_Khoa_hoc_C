// Matches com.project.coursemanagement.response.ProfileResponse
export interface ProfileResponse {
  id: string;
  username: string;
  email: string | null;
  fullName: string;
  roles: string[];
}

// Matches com.project.coursemanagement.request.UpdateProfileRequest
export interface UpdateProfileRequest {
  email?: string;
  fullName: string;
}

// Matches com.project.coursemanagement.request.ChangePasswordRequest
export interface ChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
}
