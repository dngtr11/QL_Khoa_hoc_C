import { apiClient } from "../../api/axios";
import type { PageResponse, DeleteImpactResponse, ResponseData } from "../../api/types";
import type {
  AdminUserResponse,
  AdminUsersSearchParams,
  CreateUserRequest,
  ResetPasswordRequest,
  UpdateUserRequest,
} from "./users-types";

export async function getUsers(
  params: AdminUsersSearchParams
): Promise<PageResponse<AdminUserResponse[]>> {
  const { data } = await apiClient.get<ResponseData<PageResponse<AdminUserResponse[]>>>(
    "/admin/users",
    { params }
  );
  return data.data;
}

export async function getUser(id: string): Promise<AdminUserResponse> {
  const { data } = await apiClient.get<ResponseData<AdminUserResponse>>(`/admin/users/${id}`);
  return data.data;
}

export async function createUser(payload: CreateUserRequest): Promise<AdminUserResponse> {
  const { data } = await apiClient.post<ResponseData<AdminUserResponse>>(
    "/admin/users",
    payload
  );
  return data.data;
}

export async function updateUser(
  id: string,
  payload: UpdateUserRequest
): Promise<AdminUserResponse> {
  const { data } = await apiClient.put<ResponseData<AdminUserResponse>>(
    `/admin/users/${id}`,
    payload
  );
  return data.data;
}

export async function getUserDeleteImpact(id: string): Promise<DeleteImpactResponse> {
  const { data } = await apiClient.get<ResponseData<DeleteImpactResponse>>(
    `/admin/users/${id}/delete-impact`
  );
  return data.data;
}

// Soft delete. `confirm` must be true when the item still has related data
// (the backend refuses with errorCode 45 otherwise).
export async function deleteUser(id: string, confirm = false): Promise<void> {
  await apiClient.delete<ResponseData<null>>(`/admin/users/${id}`, { params: { confirm } });
}

export async function resetUserPassword(
  id: string,
  payload: ResetPasswordRequest
): Promise<void> {
  await apiClient.put<ResponseData<null>>(`/admin/users/${id}/password`, payload);
}
