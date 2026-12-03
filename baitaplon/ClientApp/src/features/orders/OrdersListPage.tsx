import {
  CheckCircleFilled,
  ClockCircleFilled,
  CloseCircleFilled,
  ReadOutlined,
  RightOutlined,
  RollbackOutlined,
  ShoppingOutlined,
} from "@ant-design/icons";
import { useQuery } from "@tanstack/react-query";
import { Alert, Button, Empty, Pagination, Skeleton, Tag, Typography } from "antd";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { BRAND } from "../../theme";
import { formatCurrencyVnd } from "../../utils/format";
import { getOrders } from "./ordersApi";
import type { OrderItemResponse, OrderResponse, OrderStatus } from "./types";

const PAGE_SIZE = 8;

const STATUS_META: Record<
  OrderStatus,
  { color: string; label: string; icon: React.ReactNode }
> = {
  PENDING: { color: "gold", label: "Chờ thanh toán", icon: <ClockCircleFilled /> },
  PAID: { color: "green", label: "Đã thanh toán", icon: <CheckCircleFilled /> },
  FAILED: { color: "red", label: "Thất bại", icon: <CloseCircleFilled /> },
  CANCELLED: { color: "default", label: "Đã hủy", icon: <CloseCircleFilled /> },
  REFUNDED: { color: "blue", label: "Đã hoàn tiền", icon: <RollbackOutlined /> },
};

// Cùng bộ gradient với trang danh mục khóa học, dùng làm ảnh đại diện dự phòng khi
// khóa học chưa có ảnh bìa — giữ giao diện đồng nhất giữa các trang.
const COVER_GRADIENTS = [
  "linear-gradient(135deg,#4F46E5 0%,#7C3AED 100%)",
  "linear-gradient(135deg,#0EA5E9 0%,#4F46E5 100%)",
  "linear-gradient(135deg,#059669 0%,#0EA5E9 100%)",
  "linear-gradient(135deg,#DB2777 0%,#7C3AED 100%)",
  "linear-gradient(135deg,#D97706 0%,#DB2777 100%)",
];

function ItemThumb({ item, index }: { item: OrderItemResponse; index: number }) {
  const gradient = COVER_GRADIENTS[item.courseId % COVER_GRADIENTS.length];
  return (
    <div
      title={item.courseTitle}
      style={{
        width: 40,
        height: 40,
        borderRadius: 8,
        overflow: "hidden",
        border: "2px solid #fff",
        boxShadow: "0 0 0 1px rgba(16,24,40,0.08)",
        marginLeft: index === 0 ? 0 : -14,
        background: item.courseThumbnailUrl ? undefined : gradient,
        flexShrink: 0,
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
        <ReadOutlined style={{ color: "#fff", fontSize: 14 }} />
      )}
    </div>
  );
}

function OrderCard({ order, onClick }: { order: OrderResponse; onClick: () => void }) {
  const meta = STATUS_META[order.status] ?? STATUS_META.PENDING;
  const visibleItems = order.items.slice(0, 4);
  const extraCount = order.items.length - visibleItems.length;

  return (
    <div
      onClick={onClick}
      style={{
        background: "#fff",
        borderRadius: 14,
        border: "1px solid #EEF0F6",
        boxShadow: "0 1px 2px rgba(16,24,40,0.06)",
        padding: "18px 20px",
        marginBottom: 14,
        cursor: "pointer",
        display: "flex",
        alignItems: "center",
        gap: 20,
        transition: "box-shadow 0.15s, border-color 0.15s",
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.boxShadow = "0 4px 14px rgba(16,24,40,0.10)";
        e.currentTarget.style.borderColor = "#E0E3F5";
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.boxShadow = "0 1px 2px rgba(16,24,40,0.06)";
        e.currentTarget.style.borderColor = "#EEF0F6";
      }}
    >
      <div style={{ display: "flex", alignItems: "center", flexShrink: 0 }}>
        {visibleItems.map((item, i) => (
          <ItemThumb key={item.id} item={item} index={i} />
        ))}
        {extraCount > 0 && (
          <div
            style={{
              width: 40,
              height: 40,
              borderRadius: 8,
              marginLeft: -14,
              border: "2px solid #fff",
              boxShadow: "0 0 0 1px rgba(16,24,40,0.08)",
              background: BRAND.siderBg,
              color: "#fff",
              fontSize: 12,
              fontWeight: 600,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            +{extraCount}
          </div>
        )}
      </div>

      <div style={{ flex: 1, minWidth: 0 }}>
        <Typography.Text
          strong
          ellipsis
          style={{ display: "block", fontSize: 15, marginBottom: 2 }}
        >
          {order.items.map((i) => i.courseTitle).join(", ")}
        </Typography.Text>
        <Typography.Text type="secondary" style={{ fontSize: 13 }}>
          Mã đơn <span style={{ fontFamily: "monospace" }}>{order.orderCode}</span> ·{" "}
          {new Date(order.createDate).toLocaleString("vi-VN")}
        </Typography.Text>
      </div>

      <div style={{ textAlign: "right", flexShrink: 0, minWidth: 130 }}>
        <Typography.Text strong style={{ display: "block", fontSize: 16 }}>
          {formatCurrencyVnd(order.finalAmount)}
        </Typography.Text>
        <Tag icon={meta.icon} color={meta.color} style={{ marginTop: 4 }}>
          {meta.label}
        </Tag>
      </div>

      <RightOutlined style={{ color: "#B6BAC9", flexShrink: 0 }} />
    </div>
  );
}

export default function OrdersListPage() {
  const navigate = useNavigate();
  const [pageNumber, setPageNumber] = useState(1);

  const { data, isLoading, isError } = useQuery({
    queryKey: ["orders", pageNumber],
    queryFn: () => getOrders({ pageNumber, pageSize: PAGE_SIZE }),
  });

  return (
    <div>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 12,
          marginBottom: 20,
        }}
      >
        <div
          style={{
            width: 40,
            height: 40,
            borderRadius: 10,
            background: `linear-gradient(135deg, ${BRAND.primary} 0%, ${BRAND.primaryDark} 100%)`,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            flexShrink: 0,
          }}
        >
          <ShoppingOutlined style={{ color: "#fff", fontSize: 18 }} />
        </div>
        <div>
          <Typography.Title level={4} style={{ margin: 0 }}>
            Đơn hàng của tôi
          </Typography.Title>
          <Typography.Text type="secondary">
            {data ? `${data.totalElements} đơn hàng` : "Lịch sử mua khóa học"}
          </Typography.Text>
        </div>
      </div>

      {isError && (
        <Alert
          type="error"
          message="Không thể tải danh sách đơn hàng."
          style={{ marginBottom: 16 }}
        />
      )}

      {isLoading && (
        <div style={{ background: "#fff", borderRadius: 14, padding: 20 }}>
          <Skeleton active avatar paragraph={{ rows: 2 }} />
        </div>
      )}

      {!isLoading && (data?.content.length ?? 0) === 0 && !isError && (
        <div style={{ background: "#fff", borderRadius: 14, padding: "48px 20px" }}>
          <Empty description="Bạn chưa có đơn hàng nào">
            <Button type="primary" onClick={() => navigate("/courses")}>
              Khám phá khóa học
            </Button>
          </Empty>
        </div>
      )}

      {!isLoading &&
        (data?.content ?? []).map((order) => (
          <OrderCard key={order.id} order={order} onClick={() => navigate(`/orders/${order.id}`)} />
        ))}

      {(data?.totalElements ?? 0) > PAGE_SIZE && (
        <div style={{ display: "flex", justifyContent: "center", marginTop: 20 }}>
          <Pagination
            current={pageNumber}
            pageSize={PAGE_SIZE}
            total={data?.totalElements ?? 0}
            onChange={setPageNumber}
            showSizeChanger={false}
          />
        </div>
      )}
    </div>
  );
}
