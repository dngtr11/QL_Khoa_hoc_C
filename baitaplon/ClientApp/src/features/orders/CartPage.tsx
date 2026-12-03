import { DeleteOutlined, ReadOutlined, ShoppingCartOutlined } from "@ant-design/icons";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Alert, Button, Card, Empty, Space, Tag, Typography, message } from "antd";
import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import PageHeader from "../../components/PageHeader";
import { getMyEnrollments } from "../learning/learningApi";
import { useCartStore, type CartItem } from "../../store/cartStore";
import { formatCurrencyVnd } from "../../utils/format";
import { getErrorMessage } from "../../utils/error";
import { createOrder } from "./ordersApi";

// Backend ErrorCode -> thông báo tiếng Việt cho các lỗi thường gặp khi checkout.
const CHECKOUT_ERROR_MESSAGES: Record<string, string> = {
  "20": "Một khóa học trong giỏ hàng hiện không còn mở bán. Vui lòng bỏ khỏi giỏ hàng.",
  "21": "Bạn đã sở hữu một khóa học trong giỏ hàng rồi. Vui lòng bỏ khóa đã sở hữu khỏi giỏ trước khi thanh toán.",
};

function CartItemRow({
  item,
  owned,
  onRemove,
}: {
  item: CartItem;
  owned: boolean;
  onRemove: () => void;
}) {
  return (
    <div
      style={{
        background: "#fff",
        borderRadius: 14,
        border: "1px solid #EEF0F6",
        boxShadow: "0 1px 2px rgba(16,24,40,0.06)",
        padding: "16px 18px",
        marginBottom: 14,
        display: "flex",
        alignItems: "center",
        gap: 16,
      }}
    >
      <div
        style={{
          width: 88,
          height: 56,
          borderRadius: 8,
          overflow: "hidden",
          flexShrink: 0,
          background: item.thumbnailUrl ? undefined : "#EEF0F6",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {item.thumbnailUrl ? (
          <img
            alt={item.title}
            src={item.thumbnailUrl}
            style={{ width: "100%", height: "100%", objectFit: "cover" }}
          />
        ) : (
          <ReadOutlined style={{ color: "#98A2B3", fontSize: 20 }} />
        )}
      </div>

      <div style={{ flex: 1, minWidth: 0 }}>
        <Space size={8}>
          <Typography.Text strong ellipsis style={{ display: "block" }}>
            {item.title}
          </Typography.Text>
          {owned && <Tag color="orange">Đã sở hữu</Tag>}
        </Space>
      </div>

      <div style={{ textAlign: "right", flexShrink: 0 }}>
        <Typography.Text strong style={{ display: "block", fontSize: 15 }}>
          {formatCurrencyVnd(item.discountPrice ?? item.price)}
        </Typography.Text>
        {item.discountPrice !== null && (
          <Typography.Text delete type="secondary" style={{ fontSize: 12 }}>
            {formatCurrencyVnd(item.price)}
          </Typography.Text>
        )}
      </div>

      <Button danger type="text" icon={<DeleteOutlined />} onClick={onRemove} />
    </div>
  );
}

export default function CartPage() {
  const navigate = useNavigate();
  const items = useCartStore((s) => s.items);
  const removeItem = useCartStore((s) => s.removeItem);
  const clear = useCartStore((s) => s.clear);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Giỏ hàng chỉ tồn tại ở trình duyệt (localStorage) nên không tự biết được
  // khóa học nào đã mua trước đó — phải tự đối chiếu với danh sách đã ghi danh.
  const { data: enrollments } = useQuery({
    queryKey: ["enrollments", "my"],
    queryFn: getMyEnrollments,
  });
  const ownedCourseIds = useMemo(
    () => new Set((enrollments ?? []).map((e) => e.courseId)),
    [enrollments]
  );
  const ownedItems = useMemo(
    () => items.filter((i) => ownedCourseIds.has(i.courseId)),
    [items, ownedCourseIds]
  );

  const total = useMemo(
    () => items.reduce((sum, item) => sum + (item.discountPrice ?? item.price), 0),
    [items]
  );

  const checkoutMutation = useMutation({
    mutationFn: () => createOrder(items.map((i) => i.courseId)),
    onSuccess: (order) => {
      clear();
      message.success("Tạo đơn hàng thành công");
      navigate(`/orders/${order.id}`);
    },
    onError: (error) => {
      setErrorMessage(
        getErrorMessage(error, "Tạo đơn hàng thất bại. Vui lòng thử lại.", CHECKOUT_ERROR_MESSAGES)
      );
    },
  });

  const removeOwnedItems = () => {
    ownedItems.forEach((i) => removeItem(i.courseId));
    message.success("Đã bỏ các khóa học đã sở hữu khỏi giỏ hàng");
  };

  if (items.length === 0) {
    return (
      <div>
        <PageHeader icon={<ShoppingCartOutlined />} title="Giỏ hàng" />
        <div style={{ background: "#fff", borderRadius: 14, padding: "48px 20px" }}>
          <Empty description="Giỏ hàng của bạn đang trống">
            <Button type="primary" onClick={() => navigate("/courses")}>
              Khám phá khóa học
            </Button>
          </Empty>
        </div>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        icon={<ShoppingCartOutlined />}
        title="Giỏ hàng"
        subtitle={`${items.length} khóa học`}
      />

      {errorMessage && (
        <Alert
          type="error"
          message={errorMessage}
          closable
          onClose={() => setErrorMessage(null)}
          style={{ marginBottom: 16 }}
        />
      )}

      {ownedItems.length > 0 && (
        <Alert
          type="warning"
          showIcon
          message={`Bạn đã sở hữu ${ownedItems.length} khóa học trong giỏ hàng`}
          description="Cần bỏ các khóa học đã sở hữu (đánh dấu bên dưới) ra khỏi giỏ trước khi thanh toán."
          action={
            <Button size="small" onClick={removeOwnedItems}>
              Bỏ khóa đã sở hữu khỏi giỏ
            </Button>
          }
          style={{ marginBottom: 16 }}
        />
      )}

      {items.map((item) => (
        <CartItemRow
          key={item.courseId}
          item={item}
          owned={ownedCourseIds.has(item.courseId)}
          onRemove={() => removeItem(item.courseId)}
        />
      ))}

      <Card style={{ marginTop: 16 }}>
        <Space direction="vertical" style={{ width: "100%" }} size={12}>
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <Typography.Text strong style={{ fontSize: 16 }}>
              Tổng cộng
            </Typography.Text>
            <Typography.Text strong style={{ fontSize: 16 }}>
              {formatCurrencyVnd(total)}
            </Typography.Text>
          </div>
          <Button
            type="primary"
            icon={<ShoppingCartOutlined />}
            size="large"
            block
            disabled={ownedItems.length > 0}
            loading={checkoutMutation.isPending}
            onClick={() => {
              setErrorMessage(null);
              checkoutMutation.mutate();
            }}
          >
            {ownedItems.length > 0 ? "Vui lòng bỏ khóa đã sở hữu trước" : "Thanh toán"}
          </Button>
        </Space>
      </Card>
    </div>
  );
}
