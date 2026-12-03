import type { EnrollmentStatus } from "../learning/types";

export type CourseLevel = "BEGINNER" | "INTERMEDIATE" | "ADVANCED";

export const COURSE_LEVELS: CourseLevel[] = ["BEGINNER", "INTERMEDIATE", "ADVANCED"];

export const COURSE_LEVEL_LABELS: Record<CourseLevel, string> = {
  BEGINNER: "Cơ bản",
  INTERMEDIATE: "Trung cấp",
  ADVANCED: "Nâng cao",
};

// Matches com.project.coursemanagement.response.CourseResponse
export interface CourseResponse {
  id: number;
  title: string;
  slug: string;
  shortDescription: string | null;
  description: string | null;
  thumbnailUrl: string | null;
  price: number;
  discountPrice: number | null;
  level: CourseLevel;
  status: string;
  rejectionReason: string | null;
  categoryId: number;
  categoryName: string;
  instructorId: string;
  instructorName: string;
  totalDurationMinutes: number | null;
  ratingAvg: number | null;
  totalReviews: number | null;
  totalStudents: number | null;
  createDate: string;
}

// Matches com.project.coursemanagement.request.CourseRequest
export interface CourseRequest {
  title: string;
  slug: string;
  shortDescription?: string;
  description?: string;
  thumbnailUrl?: string;
  price: number;
  discountPrice?: number;
  level: CourseLevel;
  categoryId: number;
}

export interface CourseSearchParams {
  keyword?: string;
  categoryId?: number;
  minPrice?: number;
  maxPrice?: number;
  level?: CourseLevel;
  pageNumber?: number;
  pageSize?: number;
}

export interface MyCoursesParams {
  pageNumber?: number;
  pageSize?: number;
}

// Matches com.project.coursemanagement.response.CourseStudentResponse
export interface CourseStudentResponse {
  studentId: string;
  studentName: string;
  studentEmail: string | null;
  enrollmentStatus: EnrollmentStatus;
  progressPercent: number | null;
  enrolledAt: string;
  completedAt: string | null;
}

export interface CourseStudentsParams {
  pageNumber?: number;
  pageSize?: number;
}

export type LessonType = "VIDEO" | "DOCUMENT" | "QUIZ";

export const LESSON_TYPES: LessonType[] = ["VIDEO", "DOCUMENT", "QUIZ"];

export const LESSON_TYPE_LABELS: Record<LessonType, string> = {
  VIDEO: "Video",
  DOCUMENT: "Tài liệu",
  QUIZ: "Trắc nghiệm",
};

// Matches com.project.coursemanagement.response.LessonResponse
export interface LessonResponse {
  id: number;
  sectionId: number;
  title: string;
  type: LessonType;
  contentUrl: string | null;
  durationSeconds: number | null;
  orderIndex: number | null;
  isPreview: boolean;
}

// Matches com.project.coursemanagement.request.LessonRequest
export interface LessonRequest {
  title: string;
  type: LessonType;
  contentUrl?: string;
  durationSeconds?: number;
  orderIndex?: number;
  isPreview: boolean;
}

// Matches com.project.coursemanagement.response.SectionResponse
export interface SectionResponse {
  id: number;
  courseId: number;
  title: string;
  orderIndex: number | null;
  lessons: LessonResponse[];
}

// Matches com.project.coursemanagement.request.SectionRequest
export interface SectionRequest {
  title: string;
  orderIndex?: number;
}
