export type RevenueGroupBy = "DAY" | "MONTH" | "YEAR";

export interface RevenuePoint {
  period: string; // "yyyy-MM-dd" | "yyyy-MM" | "yyyy", depending on groupBy
  revenue: number;
}

export interface DashboardFilterParams {
  from?: string; // "yyyy-MM-dd", omitted = from the first order
  to?: string; // "yyyy-MM-dd", omitted = today
  groupBy: RevenueGroupBy;
}

export interface AdminTopCourse {
  courseId: number;
  title: string;
  totalStudents: number;
  revenue: number;
  ratingAvg: number | null;
}

// Matches com.project.coursemanagement.response.AdminDashboardResponse
export interface AdminDashboardResponse {
  totalRevenue: number;
  platformRevenue: number;
  instructorEarnings: number;
  averageOrderValue: number;
  totalOrders: number;
  pendingOrders: number;
  failedOrders: number;
  cancelledOrders: number;
  financialDataIssues: number;
  totalStudents: number;
  totalInstructors: number;
  totalCourses: number;
  publishedCourses: number;
  revenueSeries: RevenuePoint[];
  groupBy: RevenueGroupBy;
  fromDate: string;
  toDate: string;
  topCourses: AdminTopCourse[];
}

export interface InstructorCourseStat {
  courseId: number;
  title: string;
  status: string;
  totalStudents: number;
  revenue: number;
  ratingAvg: number | null;
  totalReviews: number | null;
}

// Matches com.project.coursemanagement.response.InstructorDashboardResponse
export interface InstructorDashboardResponse {
  totalRevenue: number;
  totalStudents: number;
  totalCourses: number;
  courses: InstructorCourseStat[];
  netEarnings: number;
  revenueSeries: RevenuePoint[];
  groupBy: RevenueGroupBy;
  fromDate: string;
  toDate: string;
  avgCompletionRate: number;
  topCourse: InstructorCourseStat | null;
}

export interface StudentCourseProgress {
  courseId: number;
  title: string;
  progressPercent: number;
  status: string;
}

// Matches com.project.coursemanagement.response.StudentDashboardResponse
export interface StudentDashboardResponse {
  totalEnrolledCourses: number;
  completedCourses: number;
  inProgressCourses: number;
  avgProgressPercent: number;
  totalLessonsCompleted: number;
  totalWatchedSeconds: number;
  totalQuizzesTaken: number;
  avgQuizScore: number | null;
  courseProgress: StudentCourseProgress[];
}
