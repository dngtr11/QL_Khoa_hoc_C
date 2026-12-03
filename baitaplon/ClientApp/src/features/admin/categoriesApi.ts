import { apiClient } from "../../api/axios";
import type { DeleteImpactResponse, ResponseData } from "../../api/types";
import type { CategoryRequest, CategoryResponse } from "./types";

export async function getCategories(): Promise<CategoryResponse[]> {
  const { data } = await apiClient.get<ResponseData<CategoryResponse[]>>("/categories");
  return data.data;
}

export async function getCategory(id: number): Promise<CategoryResponse> {
  const { data } = await apiClient.get<ResponseData<CategoryResponse>>(`/categories/${id}`);
  return data.data;
}

export async function createCategory(payload: CategoryRequest): Promise<CategoryResponse> {
  const { data } = await apiClient.post<ResponseData<CategoryResponse>>("/categories", payload);
  return data.data;
}

export async function updateCategory(
  id: number,
  payload: CategoryRequest
): Promise<CategoryResponse> {
  const { data } = await apiClient.put<ResponseData<CategoryResponse>>(
    `/categories/${id}`,
    payload
  );
  return data.data;
}

export async function getCategoryDeleteImpact(id: number): Promise<DeleteImpactResponse> {
  const { data } = await apiClient.get<ResponseData<DeleteImpactResponse>>(
    `/categories/${id}/delete-impact`
  );
  return data.data;
}

// Soft delete. `confirm` must be true when the item still has related data
// (the backend refuses with errorCode 45 otherwise).
export async function deleteCategory(id: number, confirm = false): Promise<void> {
  await apiClient.delete<ResponseData<null>>(`/categories/${id}`, { params: { confirm } });
}
