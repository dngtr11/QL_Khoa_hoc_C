import { apiClient } from "../../api/axios";
import type { ResponseData } from "../../api/types";
import type { JwtResponse, LoginRequest, RegisterRequest } from "./types";

export async function login(payload: LoginRequest): Promise<JwtResponse> {
  const { data } = await apiClient.post<ResponseData<JwtResponse>>(
    "/auth/login",
    payload
  );
  return data.data;
}

// Public self-registration — always creates a STUDENT account (the backend
// ignores/ doesn't accept a role field here) and logs the user in immediately.
export async function register(payload: RegisterRequest): Promise<JwtResponse> {
  const { data } = await apiClient.post<ResponseData<JwtResponse>>(
    "/auth/register",
    payload
  );
  return data.data;
}

export async function registerInstructor(payload: RegisterRequest): Promise<JwtResponse> {
  const { data } = await apiClient.post<ResponseData<JwtResponse>>(
    "/auth/register-instructor",
    payload
  );
  return data.data;
}

// Luôn trả về thành công dù email có tồn tại hay không (backend cố tình không tiết lộ
// để tránh lộ thông tin tài khoản) - trang chỉ cần hiện thông báo "kiểm tra hộp thư".
export async function forgotPassword(email: string): Promise<void> {
  await apiClient.post<ResponseData<null>>("/auth/forgot-password", { email });
}

export async function resetPasswordByToken(token: string, newPassword: string): Promise<void> {
  await apiClient.post<ResponseData<null>>("/auth/reset-password", { token, newPassword });
}
