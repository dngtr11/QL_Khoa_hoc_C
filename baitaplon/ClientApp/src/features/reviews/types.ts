// Matches com.project.coursemanagement.response.ReviewResponse
export interface ReviewResponse {
  id: number;
  courseId: number;
  studentId: string;
  studentName: string;
  rating: number;
  comment: string | null;
  createDate: string;
}

// Matches com.project.coursemanagement.request.ReviewRequest
export interface ReviewRequest {
  rating: number;
  comment?: string;
}

export interface ReviewListParams {
  pageNumber?: number;
  pageSize?: number;
}
