import { apiClient } from "../../api/axios";
import type { PageResponse, ResponseData } from "../../api/types";
import type {
  AdminWithdrawalsParams,
  CreateWithdrawalRequest,
  ProcessWithdrawalRequest,
  WalletResponse,
  WithdrawalResponse,
  WithdrawalsParams,
} from "./types";

export async function getWallet(): Promise<WalletResponse> {
  const { data } = await apiClient.get<ResponseData<WalletResponse>>("/instructor/wallet");
  return data.data;
}

export async function getMyWithdrawals(
  params: WithdrawalsParams
): Promise<PageResponse<WithdrawalResponse[]>> {
  const { data } = await apiClient.get<ResponseData<PageResponse<WithdrawalResponse[]>>>(
    "/instructor/withdrawals",
    { params }
  );
  return data.data;
}

export async function createWithdrawal(
  payload: CreateWithdrawalRequest
): Promise<WithdrawalResponse> {
  const { data } = await apiClient.post<ResponseData<WithdrawalResponse>>(
    "/instructor/withdraw",
    payload
  );
  return data.data;
}

export async function getAdminWithdrawals(
  params: AdminWithdrawalsParams
): Promise<PageResponse<WithdrawalResponse[]>> {
  const { data } = await apiClient.get<ResponseData<PageResponse<WithdrawalResponse[]>>>(
    "/admin/withdrawals",
    { params }
  );
  return data.data;
}

export async function processWithdrawal(
  id: number,
  payload: ProcessWithdrawalRequest
): Promise<WithdrawalResponse> {
  const { data } = await apiClient.post<ResponseData<WithdrawalResponse>>(
    `/admin/withdrawals/${id}/process`,
    payload
  );
  return data.data;
}
