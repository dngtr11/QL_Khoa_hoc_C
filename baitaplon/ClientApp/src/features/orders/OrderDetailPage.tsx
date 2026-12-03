import {
  ArrowLeftOutlined,
  CheckCircleFilled,
  ClockCircleFilled,
  CloseCircleFilled,
  CreditCardOutlined,
  ReadOutlined,
  RollbackOutlined,
} from "@ant-design/icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Alert,
  Button,
  Card,
  Col,
  Divider,
  Popconfirm,
  Row,
  Skeleton,
  Space,
  Tag,
  Typography,
  message,
} from "antd";
import { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { BRAND } from "../../theme";
import { formatCurrencyVnd } from "../../utils/format";
import { getErrorMessage } from "../../utils/error";
import { cancelOrder, confirmVnpayReturn, getOrder, getVnpayPaymentUrl } from "./ordersApi";
import type { OrderStatus } from "./types";

const STATUS_META: Record<OrderStatus, { color: string; label: string; icon: React.ReactNode }> = {
  PENDING: { color: "gold", label: "Chờ thanh toán", icon: <ClockCircleFilled /> },
  PAID: { color: "green", label: "Đã thanh toán", icon: <CheckCircleFilled /> },
  FAILED: { color: "red", label: "Thất bại", icon: <CloseCircleFilled /> },
  CANCELLED: { color: "default", label: "Đã hủy", icon: <CloseCircleFilled /> },
  REFUNDED: { color: "blue", label: "Đã hoàn tiền", icon: <RollbackOutlined /> },
};

const COVER_GRADIENTS = [
  "linear-gradient(135deg,#4F46E5 0%,#7C3AED 100%)",
  "linear-gradient(135deg,#0EA5E9 0%,#4F46E5 100%)",
  "linear-gradient(135deg,#059669 0%,#0EA5E9 100%)",
  "linear-gradient(135deg,#DB2777 0%,#7C3AED 100%)",
  "linear-gradient(135deg,#D97706 0%,#DB2777 100%)",
];

// Backend ErrorCode -> thông báo tiếng Việt cho các lỗi thường gặp khi thanh toán/hủy đơn.
const ORDER_ERROR_MESSAGES: Record<string, string> = {
  "23": "Đơn hàng này không còn ở trạng thái chờ thanh toán nên không thể thực hiện thao tác này.",
  "22": "Bạn không có quyền thao tác trên đơn hàng này.",
};

// vnp_ResponseCode VNPay gắn vào URL khi redirect trình duyệt về sau khi rời trang VNPay.
// Chỉ dùng để hiển thị UX ngay lập tức (đơn hàng có thật sự PAID hay không do IPN quyết định,
// không phải các mã này) - xem sprint-10-vnpay-migration.md.
const VNPAY_RETURN_CODE_MESSAGES: Record<string, string> = {
  "24": "Bạn đã hủy giao dịch trên trang VNPay.",
  "51": "Tài khoản không đủ số dư để thực hiện giao dịch.",
  "65": "Tài khoản đã vượt hạn mức giao dịch trong ngày.",
  "75": "Ngân hàng thanh toán đang bảo trì.",
  "79": "Bạn nhập sai mật khẩu thanh toán quá số lần quy định.",
};

function getVnpayReturnMessage(code: string | null): string | null {
  if (!code || code === "00") return null;
  return VNPAY_RETURN_CODE_MESSAGES[code] ?? "Thanh toán chưa hoàn tất trên VNPay. Vui lòng thử lại.";
}

export default function OrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const orderId = id ? Number(id) : undefined;
  const queryClient = useQueryClient();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const [vnpayReturnMessage] = useState(() =>
    getVnpayReturnMessage(searchParams.get("vnp_ResponseCode"))
  );

  const confirmReturnMutation = useMutation({
    mutationFn: (params: Record<string, string>) => confirmVnpayReturn(params),
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["order", orderId] });
    },
  });

  // Khi VNPay redirect trình duyệt về đây (nhận diện qua vnp_SecureHash), gọi ngay backend để
  // xác nhận thanh toán bằng chính dữ liệu này - cùng logic kiểm tra chữ ký/số tiền như IPN
  // thật, chỉ khác là do trình duyệt tự gọi thay vì server VNPay gọi ngầm. Cần thiết vì IPN
  // thật của VNPay không gọi được vào localhost khi đang phát triển (xem
  // sprint-10-vnpay-migration.md). Sau đó dọn sạch query string khỏi URL để refresh trang
  // không gọi lại lần nữa và URL gọn hơn khi chia sẻ.
  useEffect(() => {
    if (searchParams.has("vnp_SecureHash")) {
      const params: Record<string, string> = {};
      searchParams.forEach((value, key) => {
        params[key] = value;
      });
      confirmReturnMutation.mutate(params);
    }
    if (searchParams.has("vnp_ResponseCode")) {
      setSearchParams({}, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const {
    data: order,
    isLoading,
    isError,
  } = useQuery({
    queryKey: ["order", orderId],
    queryFn: () => getOrder(orderId!),
    enabled: orderId !== undefined,
    // Trong lúc chờ thanh toán, tự động hỏi lại mỗi 3s để phát hiện ngay khi VNPay
    // xác nhận thanh toán (kể cả khi người dùng quay lại từ cổng VNPay), không cần
    // người dùng tự bấm F5.
    refetchInterval: (query) => (query.state.data?.status === "PENDING" ? 3000 : false),
  });

  const vnpayMutation = useMutation({
    mutationFn: () => getVnpayPaymentUrl(orderId!),
    onSuccess: (url) => {
      window.location.href = url;
    },
    onError: (error) => {
      message.error(
        getErrorMessage(error, "Không thể tạo link thanh toán VNPay. Vui lòng thử lại.")
      );
    },
  });

  const cancelMutation = useMutation({
    mutationFn: () => cancelOrder(orderId!),
    onSuccess: (updated) => {
      queryClient.setQueryData(["order", orderId], updated);
      queryClient.invalidateQueries({ queryKey: ["orders"] });
      message.success("Đã hủy đơn hàng");
    },
    onError: (error) => {
      setErrorMessage(
        getErrorMessage(error, "Hủy đơn hàng thất bại. Vui lòng thử lại.", ORDER_ERROR_MESSAGES)
      );
    },
  });

  if (isLoading) {
    return <Skeleton active />;
  }

  if (isError || !order) {
    return <Alert type="error" message="Không thể tải thông tin đơn hàng." />;
  }

  const meta = STATUS_META[order.status] ?? STATUS_META.PENDING;

  return (
    <div>
      <Link
        to="/orders"
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: 6,
          color: "#667085",
          fontSize: 13,
          marginBottom: 12,
        }}
      >
        <ArrowLeftOutlined /> Đơn hàng của tôi
      </Link>

      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 20,
          flexWrap: "wrap",
          gap: 12,
        }}
      >
        <div>
          <Typography.Title level={4} style={{ margin: 0 }}>
            Chi tiết đơn hàng
          </Typography.Title>
          <Typography.Text type="secondary" style={{ fontFamily: "monospace" }}>
            {order.orderCode}
          </Typography.Text>
        </div>
        <Tag icon={meta.icon} color={meta.color} style={{ fontSize: 14, padding: "4px 12px" }}>
          {meta.label}
        </Tag>
      </div>

      {errorMessage && (
        <Alert
          type="error"
          message={errorMessage}
          closable
          onClose={() => setErrorMessage(null)}
          style={{ marginBottom: 16 }}
        />
      )}

      {vnpayReturnMessage && order.status === "PENDING" && (
        <Alert
          type="warning"
          showIcon
          message="Thanh toán chưa hoàn tất"
          description={vnpayReturnMessage}
          closable
          style={{ marginBottom: 16 }}
        />
      )}

      {order.status === "PAID" && (
        <Alert
          type="success"
          showIcon
          message="Đơn hàng đã thanh toán. Bạn có thể bắt đầu học ngay."
          action={
            <Link to="/learning">
              <Button size="small" type="primary">
                Vào học ngay
              </Button>
            </Link>
          }
          style={{ marginBottom: 16 }}
        />
      )}

      <Row gutter={24}>
        <Col xs={24} lg={15}>
          <Card
            title={`Khóa học trong đơn (${order.items.length})`}
            style={{ marginBottom: 16 }}
            styles={{ body: { padding: 0 } }}
          >
            {order.items.map((item, index) => {
              const gradient = COVER_GRADIENTS[item.courseId % COVER_GRADIENTS.length];
              return (
                <div
                  key={item.id}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 14,
                    padding: "14px 20px",
                    borderTop: index === 0 ? "none" : "1px solid #F0F1F6",
                  }}
                >
                  <div
                    style={{
                      width: 56,
                      height: 56,
                      borderRadius: 10,
                      overflow: "hidden",
                      flexShrink: 0,
                      background: item.courseThumbnailUrl ? undefined : gradient,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    {item.courseThumbnailUrl ? (
                      <img
                        src={item.courseThumbnailUrl}
                        alt={item.courseTitle}
                        style={{ width: "100%", height: "100%", objectFit: "cover" }}
                      />
                    ) : (
                      <ReadOutlined style={{ color: "#fff", fontSize: 20 }} />
                    )}
                  </div>
                  <Typography.Text strong style={{ flex: 1 }}>
                    {item.courseTitle}
                  </Typography.Text>
                  <Typography.Text style={{ flexShrink: 0 }}>
                    {formatCurrencyVnd(item.price)}
                  </Typography.Text>
                </div>
              );
            })}
          </Card>

          {order.status === "PENDING" && (
            <Card title="Thanh toán qua VNPay" style={{ marginBottom: 16 }}>
              <Space direction="vertical" size={16} style={{ width: "100%" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <Typography.Text type="secondary">Số tiền cần thanh toán</Typography.Text>
                  <Typography.Text strong style={{ fontSize: 18, color: BRAND.primary }}>
                    {formatCurrencyVnd(order.finalAmount)}
                  </Typography.Text>
                </div>
                <Typography.Paragraph type="secondary" style={{ margin: 0 }}>
                  Bạn sẽ được chuyển sang cổng thanh toán VNPay để hoàn tất — hỗ trợ thẻ ATM nội
                  địa, thẻ quốc tế Visa/Master/JCB, ví điện tử và quét mã QR ngân hàng.
                </Typography.Paragraph>
                <Button
                  type="primary"
                  size="large"
                  block
                  icon={<CreditCardOutlined />}
                  loading={vnpayMutation.isPending}
                  disabled={vnpayMutation.isPending}
                  onClick={() => vnpayMutation.mutate()}
                >
                  Thanh toán qua VNPay
                </Button>
                <Alert
                  type="warning"
                  showIcon
                  message="Sau khi bấm nút, bạn sẽ được chuyển hướng sang trang VNPay"
                  description="Hoàn tất thanh toán trên VNPay rồi quay lại đây — trang này sẽ tự động cập nhật trạng thái đơn hàng trong giây lát sau khi nhận được xác nhận thanh toán."
                />
              </Space>
            </Card>
          )}
        </Col>

        <Col xs={24} lg={9}>
          <Card
            title="Tóm tắt thanh toán"
            style={{ marginBottom: 16, position: "sticky", top: 24 }}
          >
            <Space direction="vertical" style={{ width: "100%" }} size={10}>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <Typography.Text type="secondary">Ngày đặt</Typography.Text>
                <Typography.Text>{new Date(order.createDate).toLocaleString("vi-VN")}</Typography.Text>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <Typography.Text type="secondary">Tổng tiền</Typography.Text>
                <Typography.Text>{formatCurrencyVnd(order.totalAmount)}</Typography.Text>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <Typography.Text type="secondary">Giảm giá</Typography.Text>
                <Typography.Text style={{ color: "#16A34A" }}>
                  -{formatCurrencyVnd(order.discountAmount)}
                </Typography.Text>
              </div>
              <Divider style={{ margin: "4px 0" }} />
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <Typography.Text strong style={{ fontSize: 15 }}>
                  Thành tiền
                </Typography.Text>
                <Typography.Text strong style={{ fontSize: 20, color: BRAND.primary }}>
                  {formatCurrencyVnd(order.finalAmount)}
                </Typography.Text>
              </div>
            </Space>

            {order.status === "PENDING" && (
              <>
                <Divider style={{ margin: "16px 0" }} />
                <Space direction="vertical" size={10} style={{ width: "100%" }}>
                  <Popconfirm
                    title="Hủy đơn hàng này?"
                    okText="Hủy đơn"
                    cancelText="Không"
                    onConfirm={() => {
                      setErrorMessage(null);
                      cancelMutation.mutate();
                    }}
                  >
                    <Button danger block loading={cancelMutation.isPending}>
                      Hủy đơn
                    </Button>
                  </Popconfirm>
                </Space>
              </>
            )}
          </Card>
        </Col>
      </Row>
    </div>
  );
}
