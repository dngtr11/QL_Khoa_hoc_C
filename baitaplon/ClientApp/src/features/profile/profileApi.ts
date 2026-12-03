import { apiClient } from "../../api/axios";
import type { ResponseData } from "../../api/types";
import type { ChangePasswordRequest, ProfileResponse, UpdateProfileRequest } from "./types";

export async function getProfile(): Promise<ProfileResponse> {
  const { data } = await apiClient.get<ResponseData<ProfileResponse>>("/users/me");
  return data.data;
}

export async function updateProfile(payload: UpdateProfileRequest): Promise<ProfileResponse> {
  const { data } = await apiClient.put<ResponseData<ProfileResponse>>("/users/me", payload);
  return data.data;
}

export async function changePassword(payload: ChangePasswordRequest): Promise<void> {
  await apiClient.put<ResponseData<null>>("/users/me/password", payload);
}
