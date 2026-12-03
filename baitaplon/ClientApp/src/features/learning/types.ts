import type { LessonType } from "../courses/types";

export type EnrollmentStatus = "ACTIVE" | "COMPLETED" | "CANCELLED";

export type LessonProgressStatus = "NOT_STARTED" | "IN_PROGRESS" | "COMPLETED";

export const ENROLLMENT_STATUS_LABELS: Record<EnrollmentStatus, string> = {
  ACTIVE: "Đang học",
  COMPLETED: "Đã hoàn thành",
  CANCELLED: "Đã hủy",
};

// Matches com.project.coursemanagement.response.EnrollmentResponse
export interface EnrollmentResponse {
  id: number;
  courseId: number;
  courseTitle: string;
  courseThumbnailUrl: string | null;
  status: EnrollmentStatus;
  progressPercent: number | null;
  enrolledAt: string;
  completedAt: string | null;
}

// Matches com.project.coursemanagement.response.LessonProgressResponse
export interface LessonProgressResponse {
  lessonId: number;
  sectionId: number;
  title: string;
  type: LessonType;
  durationSeconds: number | null;
  isPreview: boolean;
  status: LessonProgressStatus;
  watchedSeconds: number;
  completedAt: string | null;
  // NOTE: the /courses/{id}/progress endpoint does not actually populate this
  // (it's a progress summary, not content). Real playable contentUrl must be
  // fetched separately via coursesApi.getSections(courseId) and cross-referenced
  // by lessonId. Kept here only to match the documented response shape.
  contentUrl?: string;
}

export interface CourseProgressSectionResponse {
  sectionId: number;
  sectionTitle: string;
  lessons: LessonProgressResponse[];
}

// Matches com.project.coursemanagement.response.CourseProgressResponse
export interface CourseProgressResponse {
  courseId: number;
  courseTitle: string;
  progressPercent: number;
  enrollmentStatus: EnrollmentStatus;
  sections: CourseProgressSectionResponse[];
}

// Matches com.project.coursemanagement.request.UpdateProgressRequest (PUT /lessons/{id}/progress body)
export interface UpdateProgressRequest {
  watchedSeconds?: number;
  markCompleted?: boolean;
}

export interface UpdateProgressResponse {
  lessonId: number;
  status: string;
  watchedSeconds: number;
  completedAt: string | null;
}
