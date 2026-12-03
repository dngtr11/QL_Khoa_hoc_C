import { apiClient } from "../../api/axios";
import type { PageResponse, DeleteImpactResponse, ResponseData } from "../../api/types";
import type {
  CourseRequest,
  CourseResponse,
  CourseSearchParams,
  CourseStudentResponse,
  CourseStudentsParams,
  LessonRequest,
  LessonResponse,
  MyCoursesParams,
  SectionRequest,
  SectionResponse,
} from "./types";

export async function getCourses(
  params: CourseSearchParams
): Promise<PageResponse<CourseResponse[]>> {
  const { data } = await apiClient.get<ResponseData<PageResponse<CourseResponse[]>>>(
    "/courses",
    { params }
  );
  return data.data;
}

export async function getMyCourses(
  params: MyCoursesParams
): Promise<PageResponse<CourseResponse[]>> {
  const { data } = await apiClient.get<ResponseData<PageResponse<CourseResponse[]>>>(
    "/courses/my-courses",
    { params }
  );
  return data.data;
}

export async function getAdminCourses(params: {
  keyword?: string;
  status?: string;
  pageNumber?: number;
  pageSize?: number;
}): Promise<PageResponse<CourseResponse[]>> {
  const { data } = await apiClient.get<ResponseData<PageResponse<CourseResponse[]>>>(
    "/courses/admin/all",
    { params }
  );
  return data.data;
}

export async function getCourse(id: number): Promise<CourseResponse> {
  const { data } = await apiClient.get<ResponseData<CourseResponse>>(`/courses/${id}`);
  return data.data;
}

export async function createCourse(payload: CourseRequest): Promise<CourseResponse> {
  const { data } = await apiClient.post<ResponseData<CourseResponse>>("/courses", payload);
  return data.data;
}

export async function updateCourse(
  id: number,
  payload: CourseRequest
): Promise<CourseResponse> {
  const { data } = await apiClient.put<ResponseData<CourseResponse>>(
    `/courses/${id}`,
    payload
  );
  return data.data;
}

export async function getCourseDeleteImpact(id: number): Promise<DeleteImpactResponse> {
  const { data } = await apiClient.get<ResponseData<DeleteImpactResponse>>(
    `/courses/${id}/delete-impact`
  );
  return data.data;
}

// Soft delete. `confirm` must be true when the item still has related data
// (the backend refuses with errorCode 45 otherwise).
export async function deleteCourse(id: number, confirm = false): Promise<void> {
  await apiClient.delete<ResponseData<null>>(`/courses/${id}`, { params: { confirm } });
}

export async function updateCourseStatus(
  id: number,
  status: string,
  reason?: string
): Promise<CourseResponse> {
  const { data } = await apiClient.patch<ResponseData<CourseResponse>>(
    `/courses/${id}/status`,
    { status, reason }
  );
  return data.data;
}

export async function getPendingReviewCourses(
  params: MyCoursesParams
): Promise<PageResponse<CourseResponse[]>> {
  const { data } = await apiClient.get<ResponseData<PageResponse<CourseResponse[]>>>(
    "/courses/pending-review",
    { params }
  );
  return data.data;
}

export async function getRejectedCourses(
  params: MyCoursesParams
): Promise<PageResponse<CourseResponse[]>> {
  const { data } = await apiClient.get<ResponseData<PageResponse<CourseResponse[]>>>(
    "/courses/rejected",
    { params }
  );
  return data.data;
}

export async function getCourseStudents(
  courseId: number,
  params: CourseStudentsParams
): Promise<PageResponse<CourseStudentResponse[]>> {
  const { data } = await apiClient.get<ResponseData<PageResponse<CourseStudentResponse[]>>>(
    `/courses/${courseId}/students`,
    { params }
  );
  return data.data;
}

export async function getSections(courseId: number): Promise<SectionResponse[]> {
  const { data } = await apiClient.get<ResponseData<SectionResponse[]>>(
    `/courses/${courseId}/sections`
  );
  return data.data;
}

export async function createSection(
  courseId: number,
  payload: SectionRequest
): Promise<SectionResponse> {
  const { data } = await apiClient.post<ResponseData<SectionResponse>>(
    `/courses/${courseId}/sections`,
    payload
  );
  return data.data;
}

export async function updateSection(
  id: number,
  payload: SectionRequest
): Promise<SectionResponse> {
  const { data } = await apiClient.put<ResponseData<SectionResponse>>(
    `/sections/${id}`,
    payload
  );
  return data.data;
}

export async function getSectionDeleteImpact(id: number): Promise<DeleteImpactResponse> {
  const { data } = await apiClient.get<ResponseData<DeleteImpactResponse>>(
    `/sections/${id}/delete-impact`
  );
  return data.data;
}

// Soft delete. `confirm` must be true when the item still has related data
// (the backend refuses with errorCode 45 otherwise).
export async function deleteSection(id: number, confirm = false): Promise<void> {
  await apiClient.delete<ResponseData<null>>(`/sections/${id}`, { params: { confirm } });
}

export async function createLesson(
  sectionId: number,
  payload: LessonRequest
): Promise<LessonResponse> {
  const { data } = await apiClient.post<ResponseData<LessonResponse>>(
    `/sections/${sectionId}/lessons`,
    payload
  );
  return data.data;
}

export async function updateLesson(
  id: number,
  payload: LessonRequest
): Promise<LessonResponse> {
  const { data } = await apiClient.put<ResponseData<LessonResponse>>(
    `/lessons/${id}`,
    payload
  );
  return data.data;
}

export async function getLessonDeleteImpact(id: number): Promise<DeleteImpactResponse> {
  const { data } = await apiClient.get<ResponseData<DeleteImpactResponse>>(
    `/lessons/${id}/delete-impact`
  );
  return data.data;
}

// Soft delete. `confirm` must be true when the item still has related data
// (the backend refuses with errorCode 45 otherwise).
export async function deleteLesson(id: number, confirm = false): Promise<void> {
  await apiClient.delete<ResponseData<null>>(`/lessons/${id}`, { params: { confirm } });
}
