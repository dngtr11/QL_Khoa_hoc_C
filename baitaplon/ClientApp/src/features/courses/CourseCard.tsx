import { BookOutlined, ShoppingCartOutlined } from "@ant-design/icons";
import { Button, Card, Flex, Rate, Space, Tag, Typography, message } from "antd";
import { useNavigate } from "react-router-dom";
import { useAuthStore } from "../../store/authStore";
import { useCartStore } from "../../store/cartStore";
import { BRAND } from "../../theme";
import { formatCurrencyVnd } from "../../utils/format";
import { COURSE_LEVEL_LABELS, type CourseResponse } from "./types";

// Cùng bộ gradient dùng chung toàn app cho ảnh bìa dự phòng khi khóa học
// chưa có thumbnail thật (rất phổ biến với bộ dữ liệu demo).
const COVER_GRADIENTS = [
  "linear-gradient(135deg,#4F46E5 0%,#7C3AED 100%)",
  "linear-gradient(135deg,#0EA5E9 0%,#4F46E5 100%)",
  "linear-gradient(135deg,#059669 0%,#0EA5E9 100%)",
  "linear-gradient(135deg,#DB2777 0%,#7C3AED 100%)",
  "linear-gradient(135deg,#D97706 0%,#DB2777 100%)",
];

// Huy hiệu "Bán chạy" kiểu Udemy - tự tính từ dữ liệu đã có (đánh giá cao +
// đã có người học), không cần thêm field mới ở backend.
function isBestseller(course: CourseResponse): boolean {
  return (course.ratingAvg ?? 0) >= 4.5 && (course.totalStudents ?? 0) >= 3;
}

function CourseCover({ course, compact }: { course: CourseResponse; compact?: boolean }) {
  const height = compact ? 120 : 160;
  if (course.thumbnailUrl) {
    return (
      <img
        alt={course.title}
        src={course.thumbnailUrl}
        style={{ height, objectFit: "cover" }}
      />
    );
  }
  const gradient = COVER_GRADIENTS[course.id % COVER_GRADIENTS.length];
  return (
    <Flex align="center" justify="center" style={{ height, background: gradient, position: "relative" }}>
      <BookOutlined style={{ fontSize: compact ? 28 : 40, color: "rgba(255,255,255,0.85)" }} />
      <Tag color="gold" style={{ position: "absolute", top: 10, right: 10, fontWeight: 600, border: "none" }}>
        {COURSE_LEVEL_LABELS[course.level]}
      </Tag>
    </Flex>
  );
}

export default function CourseCard({
  course,
  compact,
  showCategory = true,
  owned = false,
}: {
  course: CourseResponse;
  compact?: boolean;
  showCategory?: boolean;
  /** Học viên đã sở hữu khóa này (đã ghi danh) - hiện nút "Vào học" thay vì "Thêm vào giỏ". */
  owned?: boolean;
}) {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const isStudent = user?.roles.includes("STUDENT") ?? false;
  const cartItems = useCartStore((s) => s.items);
  const addItem = useCartStore((s) => s.addItem);

  return (
    <Card
      hoverable
      onClick={() => navigate(`/courses/${course.id}`)}
      style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column" }}
      styles={{
        body: {
          padding: compact ? 12 : 16,
          flex: 1,
          display: "flex",
          flexDirection: "column",
        },
      }}
      cover={<CourseCover course={course} compact={compact} />}
    >
      <div style={{ minHeight: 28 }}>
        {isBestseller(course) && (
          <Tag color="gold" style={{ marginBottom: 6, fontWeight: 600, border: "none" }}>
            Bán chạy
          </Tag>
        )}
      </div>
      <Typography.Text
        strong
        style={{
          display: "-webkit-box",
          WebkitLineClamp: 2,
          WebkitBoxOrient: "vertical",
          overflow: "hidden",
          minHeight: compact ? 40 : 44,
          fontSize: compact ? 14 : undefined,
        }}
      >
        {course.title}
      </Typography.Text>
      <div
        style={{
          width: "100%",
          marginTop: 8,
          flex: 1,
          display: "flex",
          flexDirection: "column",
          gap: 6,
        }}
      >
        <Typography.Text type="secondary" style={{ fontSize: 12 }} ellipsis>
          {course.instructorName}
        </Typography.Text>
        {showCategory && (
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            {course.categoryName}
          </Typography.Text>
        )}
        <Space size={4}>
          <Typography.Text strong style={{ fontSize: 13, color: "#B45309" }}>
            {(course.ratingAvg ?? 0).toFixed(1)}
          </Typography.Text>
          <Rate disabled allowHalf defaultValue={course.ratingAvg ?? 0} style={{ fontSize: 12 }} />
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            ({course.totalReviews ?? 0})
          </Typography.Text>
        </Space>
        <Space align="baseline" size={8} style={{ marginTop: "auto" }}>
          <Typography.Text strong style={{ fontSize: compact ? 15 : 17, color: BRAND.primary }}>
            {formatCurrencyVnd(course.discountPrice ?? course.price)}
          </Typography.Text>
          {course.discountPrice !== null && (
            <Typography.Text delete type="secondary" style={{ fontSize: 12 }}>
              {formatCurrencyVnd(course.price)}
            </Typography.Text>
          )}
        </Space>

        {isStudent && owned && (
          <Button
            size="small"
            type="primary"
            block
            onClick={(e) => {
              e.stopPropagation();
              navigate(`/learning/${course.id}`);
            }}
          >
            Đã sở hữu · Vào học
          </Button>
        )}
        {isStudent && !owned && (
          <Button
            size="small"
            type={cartItems.some((i) => i.courseId === course.id) ? "default" : "primary"}
            icon={<ShoppingCartOutlined />}
            block
            disabled={cartItems.some((i) => i.courseId === course.id)}
            onClick={(e) => {
              e.stopPropagation();
              addItem({
                courseId: course.id,
                title: course.title,
                price: course.price,
                discountPrice: course.discountPrice,
                thumbnailUrl: course.thumbnailUrl,
              });
              message.success("Đã thêm vào giỏ hàng");
            }}
          >
            {cartItems.some((i) => i.courseId === course.id) ? "Đã có trong giỏ" : "Thêm vào giỏ"}
          </Button>
        )}
      </div>
    </Card>
  );
}
