import BackButton from "../../components/BackButton";
import {
  FileTextOutlined,
  LockOutlined,
  PlayCircleOutlined,
  QuestionCircleOutlined,
  ShoppingCartOutlined,
} from "@ant-design/icons";
import { useQuery } from "@tanstack/react-query";
import { Alert, Button, Card, Collapse, Rate, Skeleton, Space, Tag, Typography, message } from "antd";
import { Link, useLocation, useParams } from "react-router-dom";
import ReviewsSection from "../reviews/ReviewsSection";
import { getMyEnrollments } from "../learning/learningApi";
import { useAuthStore } from "../../store/authStore";
import { useCartStore } from "../../store/cartStore";
import { BRAND } from "../../theme";
import { formatCurrencyVnd } from "../../utils/format";
import { getCourse, getSections } from "./coursesApi";
import { COURSE_LEVEL_LABELS, type LessonResponse, type LessonType } from "./types";

function formatDuration(seconds: number | null): string | null {
  if (seconds === null) return null;
  const mm = Math.floor(seconds / 60);
  const ss = seconds % 60;
  return `${mm}:${ss.toString().padStart(2, "0")}`;
}

function lessonIcon(lesson: LessonResponse) {
  if (lesson.contentUrl === null) {
    return <LockOutlined />;
  }
  if (lesson.type === "VIDEO") {
    return <PlayCircleOutlined />;
  }
  if (lesson.type === "QUIZ") {
    return <QuestionCircleOutlined />;
  }
  return <FileTextOutlined />;
}

const LESSON_TYPE_TAG_COLOR: Record<LessonType, string> = {
  VIDEO: "blue",
  DOCUMENT: "purple",
  QUIZ: "orange",
};

export default function CourseDetailPage() {
  const { id } = useParams<{ id: string }>();
  const location = useLocation();
  const courseId = id ? Number(id) : undefined;
  const user = useAuthStore((s) => s.user);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const isStudent = user?.roles.includes("STUDENT") ?? false;
  const cartItems = useCartStore((s) => s.items);
  const addItem = useCartStore((s) => s.addItem);
  const isInCart = courseId !== undefined && cartItems.some((i) => i.courseId === courseId);

  const { data: enrollments } = useQuery({
    queryKey: ["enrollments", "my"],
    queryFn: getMyEnrollments,
    enabled: isStudent,
  });
  const isOwned =
    courseId !== undefined && (enrollments ?? []).some((e) => e.courseId === courseId);

  const {
    data: course,
    isLoading: isLoadingCourse,
    isError: isCourseError,
  } = useQuery({
    queryKey: ["course", courseId],
    queryFn: () => getCourse(courseId!),
    enabled: courseId !== undefined,
  });

  const {
    data: sections,
    isLoading: isLoadingSections,
    isError: isSectionsError,
  } = useQuery({
    queryKey: ["sections", courseId],
    queryFn: () => getSections(courseId!),
    enabled: courseId !== undefined,
  });

  if (isLoadingCourse) {
    return <div><BackButton /><Skeleton active /></div>;
  }

  if (isCourseError || !course) {
    return <div><BackButton /><Alert type="error" message="Không thể tải thông tin khóa học." /></div>;
  }

  return (
    <div>
      <BackButton />
      <Card style={{ marginBottom: 16 }} styles={{ body: { padding: 0 } }}>
        {course.thumbnailUrl ? (
          <img
            alt={course.title}
            src={course.thumbnailUrl}
            style={{ width: "100%", maxHeight: 320, objectFit: "cover" }}
          />
        ) : (
          <div
            style={{
              height: 200,
              background: `linear-gradient(120deg, ${BRAND.siderBg} 0%, ${BRAND.primary} 100%)`,
            }}
          />
        )}
        <div style={{ padding: 24 }}>
        <Typography.Title level={3} style={{ marginTop: 0 }}>
          {course.title}
        </Typography.Title>
        <Space wrap style={{ marginBottom: 12 }}>
          <Tag color="blue">{COURSE_LEVEL_LABELS[course.level]}</Tag>
          <Tag>{course.categoryName}</Tag>
          <Rate disabled allowHalf defaultValue={course.ratingAvg ?? 0} style={{ fontSize: 14 }} />
          <Typography.Text type="secondary">
            ({course.totalReviews ?? 0} đánh giá · {course.totalStudents ?? 0} học viên)
          </Typography.Text>
        </Space>
        <Typography.Paragraph type="secondary">{course.shortDescription}</Typography.Paragraph>
        {course.description && <Typography.Paragraph>{course.description}</Typography.Paragraph>}
        <Space direction="vertical" size={4}>
          <Typography.Text strong style={{ fontSize: 24, color: BRAND.primary }}>
            {formatCurrencyVnd(course.discountPrice ?? course.price)}
          </Typography.Text>
          {course.discountPrice !== null && (
            <Typography.Text delete type="secondary">
              {formatCurrencyVnd(course.price)}
            </Typography.Text>
          )}
          <Typography.Text type="secondary">Giảng viên: {course.instructorName}</Typography.Text>
          {!isAuthenticated && (
            <Link to="/login" state={{ from: location.pathname }}>
              <Button type="primary" icon={<ShoppingCartOutlined />} style={{ marginTop: 8 }}>
                Đăng nhập để mua khóa học
              </Button>
            </Link>
          )}
          {isStudent && isOwned && (
            <Link to={`/learning/${course.id}`}>
              <Button type="primary" style={{ marginTop: 8 }}>
                Đã sở hữu · Vào học ngay
              </Button>
            </Link>
          )}
          {isStudent && !isOwned && (
            <Button
              type="primary"
              icon={<ShoppingCartOutlined />}
              disabled={isInCart}
              style={{ marginTop: 8 }}
              onClick={() => {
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
              {isInCart ? "Đã có trong giỏ" : "Thêm vào giỏ hàng"}
            </Button>
          )}
        </Space>
        </div>
      </Card>

      <Card>
        <Typography.Title level={4}>Nội dung khóa học</Typography.Title>

        {isSectionsError && (
          <Alert
            type="error"
            message="Không thể tải nội dung khóa học."
            style={{ marginBottom: 16 }}
          />
        )}

        {isLoadingSections ? (
          <Skeleton active />
        ) : !sections || sections.length === 0 ? (
          <Typography.Text type="secondary">Chưa có nội dung.</Typography.Text>
        ) : (
          <Collapse
            items={sections.map((section) => ({
              key: section.id,
              label: section.title,
              children: (
                <Space direction="vertical" style={{ width: "100%" }}>
                  {section.lessons.length === 0 ? (
                    <Typography.Text type="secondary">Chưa có bài học.</Typography.Text>
                  ) : (
                    section.lessons.map((lesson) => (
                      <div
                        key={lesson.id}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: 8,
                          padding: "6px 0",
                        }}
                      >
                        <Space>
                          {lessonIcon(lesson)}
                          <Typography.Text>{lesson.title}</Typography.Text>
                          <Tag color={LESSON_TYPE_TAG_COLOR[lesson.type]}>{lesson.type}</Tag>
                          {lesson.isPreview && <Tag color="green">Xem thử</Tag>}
                        </Space>
                        {formatDuration(lesson.durationSeconds) && (
                          <Typography.Text type="secondary">
                            {formatDuration(lesson.durationSeconds)}
                          </Typography.Text>
                        )}
                      </div>
                    ))
                  )}
                </Space>
              ),
            }))}
          />
        )}
      </Card>

      <ReviewsSection courseId={course.id} />
    </div>
  );
}
