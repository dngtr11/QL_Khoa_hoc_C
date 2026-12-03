export type OrderStatus = "PENDING" | "PAID" | "FAILED" | "CANCELLED" | "REFUNDED";

// Matches com.project.coursemanagement.response.OrderItemResponse
export interface OrderItemResponse {
  id: number;
  courseId: number;
  courseTitle: string;
  courseThumbnailUrl: string | null;
  price: number;
}

// Matches com.project.coursemanagement.response.OrderResponse
export interface OrderResponse {
  id: number;
  orderCode: string;
  studentId: string;
  totalAmount: number;
  discountAmount: number;
  finalAmount: number;
  status: OrderStatus;
  paymentMethod: string | null;
  createDate: string;
  items: OrderItemResponse[];
}

// Matches com.project.coursemanagement.request.CreateOrderRequest
export interface CreateOrderRequest {
  courseIds: number[];
}

export interface OrdersParams {
  pageNumber?: number;
  pageSize?: number;
}

export interface AdminOrderResponse extends OrderResponse {
  studentName: string;
  studentEmail: string | null;
  transactionCode: string | null;
  transactionProvider: string | null;
  transactionStatus: string | null;
  paidAt: string | null;
}

export interface AdminOrdersParams extends OrdersParams {
  keyword?: string;
  status?: OrderStatus;
  from?: string;
  to?: string;
}
