import { apiClient } from "../../api/axios";
import type { PageResponse, ResponseData } from "../../api/types";
import type { AdminOrderResponse, AdminOrdersParams, CreateOrderRequest, OrderResponse, OrdersParams } from "./types";

export async function createOrder(courseIds: number[]): Promise<OrderResponse> {
  const payload: CreateOrderRequest = { courseIds };
  const { data } = await apiClient.post<ResponseData<OrderResponse>>("/orders", payload);
  return data.data;
}

export async function getOrders(params: OrdersParams): Promise<PageResponse<OrderResponse[]>> {
  const { data } = await apiClient.get<ResponseData<PageResponse<OrderResponse[]>>>("/orders", {
    params,
  });
  return data.data;
}

export async function getOrder(id: number): Promise<OrderResponse> {
  const { data } = await apiClient.get<ResponseData<OrderResponse>>(`/orders/${id}`);
  return data.data;
}

export async function getVnpayPaymentUrl(orderId: number): Promise<string> {
  const { data } = await apiClient.post<ResponseData<{ paymentUrl: string }>>(
    `/orders/${orderId}/vnpay-payment-url`
  );
  return data.data.paymentUrl;
}

// Chạy đúng logic xác thực + xác nhận thanh toán như IPN thật của VNPay (chữ ký, số tiền,
// trạng thái đơn), nhưng do chính trình duyệt gọi ngay khi VNPay redirect về - dùng cho môi
// trường phát triển local (localhost) nơi VNPay không tự gọi IPN vào được. Không dùng
// ResponseData bao ngoài vì đây là endpoint dùng chung với IPN thật, cùng 1 định dạng JSON.
export async function confirmVnpayReturn(
  params: Record<string, string>
): Promise<{ RspCode: string; Message: string }> {
  const { data } = await apiClient.post<{ RspCode: string; Message: string }>(
    "/payments/vnpay/return-confirm",
    null,
    { params }
  );
  return data;
}

export async function cancelOrder(id: number): Promise<OrderResponse> {
  const { data } = await apiClient.post<ResponseData<OrderResponse>>(`/orders/${id}/cancel`);
  return data.data;
}

export async function getAdminOrders(
  params: AdminOrdersParams
): Promise<PageResponse<AdminOrderResponse[]>> {
  const { data } = await apiClient.get<ResponseData<PageResponse<AdminOrderResponse[]>>>(
    "/admin/orders",
    { params }
  );
  return data.data;
}

export async function exportAdminOrders(params: Omit<AdminOrdersParams, "pageNumber" | "pageSize">) {
  const response = await apiClient.get<Blob>("/admin/orders/export", {
    params,
    responseType: "blob",
  });
  const url = URL.createObjectURL(response.data);
  const link = document.createElement("a");
  link.href = url;
  link.download = `bao-cao-don-hang-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
