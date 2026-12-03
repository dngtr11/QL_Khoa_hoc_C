// Matches com.project.coursemanagement.request.AuthRequest
export interface LoginRequest {
  email: string;
  password: string;
}

// Matches com.project.coursemanagement.request.RegisterRequest
export interface RegisterRequest {
  password: string;
  fullName: string;
  email: string;
}

// Matches com.project.coursemanagement.response.common.JwtResponse
export interface JwtResponse {
  id: string;
  token: string;
  type: string;
  username: string;
  fullName: string;
  roles: { authority: string }[];
}
