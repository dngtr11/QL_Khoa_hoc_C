// Matches com.project.coursemanagement.response.common.ResponseData<T>
export interface ResponseData<T> {
  status: number;
  errorCode: string | null;
  message: string;
  timestamp: string;
  data: T;
}

// Matches com.project.coursemanagement.response.DeleteImpactResponse — what a
// (soft) delete will take down with it, returned by GET .../{id}/delete-impact.
export interface DeleteImpactResponse {
  hasRelatedData: boolean;
  totalRelated: number;
  items: { key: string; label: string; count: number }[];
}

// Matches com.project.coursemanagement.response.common.PageResponse<T>
export interface PageResponse<T> {
  content: T;
  pageNumber: number;
  pageSize: number;
  totalElements: number;
}
