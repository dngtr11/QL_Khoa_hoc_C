// Matches com.project.coursemanagement.response.WalletResponse
export interface WalletResponse {
  balance: number;
  frozenBalance: number;
}

export type WithdrawalStatus = "PENDING" | "APPROVED" | "REJECTED";

// Matches com.project.coursemanagement.response.WithdrawalResponse
export interface WithdrawalResponse {
  id: number;
  instructorId: string;
  instructorName?: string; // present on the admin list endpoint
  amount: number;
  bankName: string;
  bankAccountNumber: string;
  bankAccountHolder: string;
  status: WithdrawalStatus;
  reason: string | null;
  processedAt: string | null;
  createDate: string;
}

// Matches com.project.coursemanagement.request.CreateWithdrawalRequest
export interface CreateWithdrawalRequest {
  amount: number; // must be >= 500000, validated server-side too
  bankName: string;
  bankAccountNumber: string;
  bankAccountHolder: string;
}

export type WithdrawalAction = "APPROVE" | "REJECT";

// Matches com.project.coursemanagement.request.ProcessWithdrawalRequest
export interface ProcessWithdrawalRequest {
  action: WithdrawalAction;
  reason?: string; // required by the backend when action is REJECT
}

export interface WithdrawalsParams {
  pageNumber?: number;
  pageSize?: number;
}

export interface AdminWithdrawalsParams extends WithdrawalsParams {
  status?: WithdrawalStatus;
}

export const MIN_WITHDRAWAL_AMOUNT = 500_000;

export const WITHDRAWAL_STATUS_LABELS: Record<WithdrawalStatus, string> = {
  PENDING: "Chờ duyệt",
  APPROVED: "Đã duyệt",
  REJECTED: "Từ chối",
};

export const WITHDRAWAL_STATUS_COLORS: Record<WithdrawalStatus, string> = {
  PENDING: "gold",
  APPROVED: "green",
  REJECTED: "red",
};
