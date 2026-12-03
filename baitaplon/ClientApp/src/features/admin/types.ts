// Matches com.project.coursemanagement.response.CategoryResponse
export interface CategoryResponse {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  parentId: number | null;
  createDate: string;
  modifiedDate: string;
}

// Matches com.project.coursemanagement.request.CategoryRequest
export interface CategoryRequest {
  name: string;
  slug: string;
  description?: string;
  parentId?: number | null;
}
