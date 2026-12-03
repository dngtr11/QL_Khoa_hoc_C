import { apiClient } from "../../api/axios";
import type { PageResponse, ResponseData } from "../../api/types";
import type { ReviewListParams, ReviewRequest, ReviewResponse } from "./types";

export async function getReviews(
  courseId: number,
  params: ReviewListParams
): Promise<PageResponse<ReviewResponse[]>> {
  const { data } = await apiClient.get<ResponseData<PageResponse<ReviewResponse[]>>>(
    `/courses/${courseId}/reviews`,
    { params }
  );
  return data.data;
}

export async function getMyReview(courseId: number): Promise<ReviewResponse | null> {
  const { data } = await apiClient.get<ResponseData<ReviewResponse | null>>(
    `/courses/${courseId}/reviews/my`
  );
  return data.data;
}

export async function createReview(
  courseId: number,
  payload: ReviewRequest
): Promise<ReviewResponse> {
  const { data } = await apiClient.post<ResponseData<ReviewResponse>>(
    `/courses/${courseId}/reviews`,
    payload
  );
  return data.data;
}

export async function updateReview(
  id: number,
  payload: ReviewRequest
): Promise<ReviewResponse> {
  const { data } = await apiClient.put<ResponseData<ReviewResponse>>(`/reviews/${id}`, payload);
  return data.data;
}

export async function deleteReview(id: number): Promise<void> {
  await apiClient.delete<ResponseData<null>>(`/reviews/${id}`);
}
