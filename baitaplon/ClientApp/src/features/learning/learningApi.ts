import { apiClient } from "../../api/axios";
import type { ResponseData } from "../../api/types";
import type {
  CourseProgressResponse,
  EnrollmentResponse,
  UpdateProgressRequest,
  UpdateProgressResponse,
} from "./types";

export async function getMyEnrollments(): Promise<EnrollmentResponse[]> {
  const { data } = await apiClient.get<ResponseData<EnrollmentResponse[]>>("/enrollments/my");
  return data.data;
}

export async function getCourseProgress(courseId: number): Promise<CourseProgressResponse> {
  const { data } = await apiClient.get<ResponseData<CourseProgressResponse>>(
    `/courses/${courseId}/progress`
  );
  return data.data;
}

export async function updateLessonProgress(
  lessonId: number,
  payload: UpdateProgressRequest
): Promise<UpdateProgressResponse> {
  const { data } = await apiClient.put<ResponseData<UpdateProgressResponse>>(
    `/lessons/${lessonId}/progress`,
    payload
  );
  return data.data;
}
