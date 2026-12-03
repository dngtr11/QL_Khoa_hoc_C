import { apiClient } from "../../api/axios";
import type { ResponseData } from "../../api/types";
import type {
  AdminDashboardResponse,
  DashboardFilterParams,
  InstructorDashboardResponse,
  StudentDashboardResponse,
} from "./types";

export async function getAdminDashboard(params: DashboardFilterParams): Promise<AdminDashboardResponse> {
  const { data } = await apiClient.get<ResponseData<AdminDashboardResponse>>("/dashboard/admin", { params });
  return data.data;
}

export async function getInstructorDashboard(
  params: DashboardFilterParams,
): Promise<InstructorDashboardResponse> {
  const { data } = await apiClient.get<ResponseData<InstructorDashboardResponse>>("/dashboard/instructor", {
    params,
  });
  return data.data;
}

export async function getStudentDashboard(): Promise<StudentDashboardResponse> {
  const { data } =
    await apiClient.get<ResponseData<StudentDashboardResponse>>("/dashboard/student");
  return data.data;
}
