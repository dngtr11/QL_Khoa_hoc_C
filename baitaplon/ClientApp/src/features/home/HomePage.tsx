import {
  ArrowRightOutlined,
  AppstoreOutlined,
  BankOutlined,
  BulbOutlined,
  CameraOutlined,
  CodeOutlined,
  DatabaseOutlined,
  DollarOutlined,
  GlobalOutlined,
  ReadOutlined,
  RocketOutlined,
  SafetyCertificateOutlined,
  SoundOutlined,
  TeamOutlined,
  ThunderboltOutlined,
} from "@ant-design/icons";
import { useQuery } from "@tanstack/react-query";
import { Button, Card, Col, Flex, Row, Skeleton, Space, Typography } from "antd";
import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { getCategories } from "../admin/categoriesApi";
import type { CategoryResponse } from "../admin/types";
import { getMyEnrollments } from "../learning/learningApi";
import { useAuthStore } from "../../store/authStore";
import { BRAND } from "../../theme";
import CourseCard from "../courses/CourseCard";
import { getCourses } from "../courses/coursesApi";

const ROW_COUNT = 4;
const CATEGORY_ROWS = 2; // số danh mục sẽ có riêng 1 dòng khóa học, ngoài dòng "Nổi bật"

// Đoán icon phù hợp theo tên danh mục (so khớp từ khóa tiếng Việt/Anh phổ biến) -
// dữ liệu danh mục không có field icon riêng nên suy luận từ tên, có fallback mặc định.
const CATEGORY_ICON_RULES: { keywords: string[]; icon: React.ReactNode }[] = [
  { keywords: ["lập trình", "code", "web", "phần mềm", "dev"], icon: <CodeOutlined /> },
  { keywords: ["dữ liệu", "data", "khoa học"], icon: <DatabaseOutlined /> },
  { keywords: ["thiết kế", "design", "đồ họa", "ui", "ux"], icon: <BulbOutlined /> },
  { keywords: ["kinh doanh", "business", "quản trị", "khởi nghiệp"], icon: <BankOutlined /> },
  { keywords: ["marketing", "quảng cáo"], icon: <SoundOutlined /> },
  { keywords: ["tài chính", "finance", "kế toán", "đầu tư"], icon: <DollarOutlined /> },
  { keywords: ["ngoại ngữ", "tiếng anh", "ngôn ngữ", "english"], icon: <GlobalOutlined /> },
  { keywords: ["nhiếp ảnh", "ảnh", "photo", "video", "âm nhạc"], icon: <CameraOutlined /> },
];

function categoryIcon(name: string): React.ReactNode {
  const lower = name.toLowerCase();
  for (const rule of CATEGORY_ICON_RULES) {
    if (rule.keywords.some((k) => lower.includes(k))) return rule.icon;
  }
  return <AppstoreOutlined />;
}

const VALUE_PROPS = [
  {
    icon: <ReadOutlined />,
    title: "Học theo tiến độ riêng",
    description: "Video, tài liệu và bài kiểm tra có sẵn mọi lúc — học khi bạn rảnh, theo dõi tiến độ rõ ràng.",
  },
  {
    icon: <SafetyCertificateOutlined />,
    title: "Giảng viên thực chiến",
    description: "Nội dung được xây dựng bởi đội ngũ giảng viên có kinh nghiệm thực tế trong ngành.",
  },
  {
    icon: <ThunderboltOutlined />,
    title: "Thanh toán an toàn",
    description: "Thanh toán qua VNPay, xác nhận tự động — vào học ngay sau khi thanh toán.",
  },
];

function CourseRow({
  title,
  viewAllParams,
  courses,
  isLoading,
  ownedCourseIds,
}: {
  title: string;
  viewAllParams?: { categoryId?: number };
  courses: import("../courses/types").CourseResponse[] | undefined;
  isLoading: boolean;
  ownedCourseIds: Set<number>;
}) {
  const navigate = useNavigate();

  if (!isLoading && (courses?.length ?? 0) === 0) return null;

  return (
    <div style={{ marginBottom: 40 }}>
      <Flex align="center" justify="space-between" style={{ marginBottom: 16 }}>
        <Typography.Title level={4} style={{ margin: 0 }}>
          {title}
        </Typography.Title>
        <Button
          type="link"
          onClick={() => {
            const search = new URLSearchParams();
            if (viewAllParams?.categoryId) search.set("categoryId", String(viewAllParams.categoryId));
            const qs = search.toString();
            navigate(qs ? `/courses?${qs}` : "/courses");
          }}
        >
          Xem tất cả <ArrowRightOutlined />
        </Button>
      </Flex>
      {isLoading ? (
        <Skeleton active />
      ) : (
        <Row gutter={[16, 16]}>
          {(courses ?? []).map((course) => (
            <Col xs={12} sm={8} md={6} key={course.id} style={{ display: "flex" }}>
              <CourseCard
                course={course}
                compact
                showCategory={false}
                owned={ownedCourseIds.has(course.id)}
              />
            </Col>
          ))}
        </Row>
      )}
    </div>
  );
}

export default function HomePage() {
  const navigate = useNavigate();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const user = useAuthStore((s) => s.user);
  const isStudent = user?.roles.includes("STUDENT") ?? false;

  const { data: enrollments } = useQuery({
    queryKey: ["enrollments", "my"],
    queryFn: getMyEnrollments,
    enabled: isStudent,
  });
  const ownedCourseIds = useMemo(
    () => new Set((enrollments ?? []).map((e) => e.courseId)),
    [enrollments]
  );

  const { data: categories } = useQuery({
    queryKey: ["categories"],
    queryFn: getCategories,
  });

  const { data: featured, isLoading: isFeaturedLoading } = useQuery({
    queryKey: ["courses", "featured"],
    queryFn: () => getCourses({ pageNumber: 1, pageSize: ROW_COUNT }),
  });

  const { data: totalCoursesPage } = useQuery({
    queryKey: ["courses", "count"],
    queryFn: () => getCourses({ pageNumber: 1, pageSize: 1 }),
  });

  // Danh mục có nhiều khóa học nổi bật nhất sẽ được ưu tiên có riêng 1 dòng -
  // đơn giản là lấy N danh mục đầu tiên vì backend chưa có endpoint đếm theo
  // danh mục; đủ dùng vì danh sách danh mục của đồ án không quá dài.
  const rowCategories = (categories ?? []).slice(0, CATEGORY_ROWS);

  // Số dòng theo danh mục cố định (CATEGORY_ROWS) nên gọi useQuery trực tiếp,
  // không lặp qua mảng có độ dài thay đổi được (rowCategories rỗng lúc
  // categories còn đang tải) - tránh vi phạm Rules of Hooks.
  const categoryRowQuery0 = useQuery({
    queryKey: ["courses", "category-row", rowCategories[0]?.id],
    queryFn: () => getCourses({ categoryId: rowCategories[0].id, pageNumber: 1, pageSize: ROW_COUNT }),
    enabled: rowCategories[0] !== undefined,
  });
  const categoryRowQuery1 = useQuery({
    queryKey: ["courses", "category-row", rowCategories[1]?.id],
    queryFn: () => getCourses({ categoryId: rowCategories[1].id, pageNumber: 1, pageSize: ROW_COUNT }),
    enabled: rowCategories[1] !== undefined,
  });
  const categoryRowQueries = [categoryRowQuery0, categoryRowQuery1];

  const goToCourses = (params?: { keyword?: string; categoryId?: number }) => {
    const search = new URLSearchParams();
    if (params?.keyword) search.set("keyword", params.keyword);
    if (params?.categoryId) search.set("categoryId", String(params.categoryId));
    const qs = search.toString();
    navigate(qs ? `/courses?${qs}` : "/courses");
  };

  return (
    <div>
      {/* Hero */}
      <div
        style={{
          background: `linear-gradient(120deg, ${BRAND.siderBg} 0%, ${BRAND.primary} 100%)`,
          borderRadius: 20,
          padding: "56px 32px",
          marginBottom: 32,
          color: "#fff",
          textAlign: "center",
        }}
      >
        <Typography.Title level={1} style={{ color: "#fff", marginTop: 0, marginBottom: 12, fontSize: 38 }}>
          Học kỹ năng mới, đúng lộ trình của bạn
        </Typography.Title>
        <Typography.Paragraph
          style={{ color: "rgba(255,255,255,0.85)", fontSize: 16, maxWidth: 620, margin: "0 auto 24px" }}
        >
          Hàng trăm bài giảng video, tài liệu và bài kiểm tra từ đội ngũ giảng viên giàu kinh nghiệm —
          học mọi lúc, theo dõi tiến độ rõ ràng, thanh toán an toàn qua VNPay.
        </Typography.Paragraph>

        <Space size={16} wrap style={{ justifyContent: "center", width: "100%" }}>
          <Button
            size="large"
            style={{ background: "#fff", color: BRAND.primary, border: "none", fontWeight: 600 }}
            onClick={() => goToCourses()}
          >
            Khám phá khóa học <ArrowRightOutlined />
          </Button>
          {isStudent ? (
            <Button
              size="large"
              type="primary"
              ghost
              icon={<ReadOutlined />}
              style={{ borderColor: "#fff", color: "#fff" }}
              onClick={() => navigate("/learning")}
            >
              Tiếp tục học
            </Button>
          ) : !isAuthenticated ? (
            <Button
              size="large"
              type="primary"
              ghost
              style={{ borderColor: "#fff", color: "#fff" }}
              onClick={() => navigate("/register")}
            >
              Đăng ký miễn phí
            </Button>
          ) : null}
        </Space>
      </div>

      {/* Trust bar */}
      {(totalCoursesPage || (categories && categories.length > 0)) && (
        <Row gutter={[16, 16]} style={{ marginBottom: 40 }}>
          <Col xs={12} sm={6}>
            <Card styles={{ body: { textAlign: "center", padding: 18 } }}>
              <Typography.Title level={3} style={{ margin: 0, color: BRAND.primary }}>
                {totalCoursesPage?.totalElements ?? "—"}
              </Typography.Title>
              <Typography.Text type="secondary">Khóa học</Typography.Text>
            </Card>
          </Col>
          <Col xs={12} sm={6}>
            <Card styles={{ body: { textAlign: "center", padding: 18 } }}>
              <Typography.Title level={3} style={{ margin: 0, color: BRAND.primary }}>
                {categories?.length ?? "—"}
              </Typography.Title>
              <Typography.Text type="secondary">Danh mục</Typography.Text>
            </Card>
          </Col>
          <Col xs={12} sm={6}>
            <Card styles={{ body: { textAlign: "center", padding: 18 } }}>
              <Typography.Title level={3} style={{ margin: 0, color: BRAND.primary }}>
                <SafetyCertificateOutlined />
              </Typography.Title>
              <Typography.Text type="secondary">Chứng nhận hoàn thành</Typography.Text>
            </Card>
          </Col>
          <Col xs={12} sm={6}>
            <Card styles={{ body: { textAlign: "center", padding: 18 } }}>
              <Typography.Title level={3} style={{ margin: 0, color: BRAND.primary }}>
                <ThunderboltOutlined />
              </Typography.Title>
              <Typography.Text type="secondary">Học theo tiến độ riêng</Typography.Text>
            </Card>
          </Col>
        </Row>
      )}

      {/* Categories */}
      {categories && categories.length > 0 && (
        <div style={{ marginBottom: 40 }}>
          <Typography.Title level={4} style={{ marginBottom: 16 }}>
            Danh mục nổi bật
          </Typography.Title>
          <Row gutter={[12, 12]}>
            {categories.slice(0, 8).map((cat: CategoryResponse) => (
              <Col xs={12} sm={8} md={6} key={cat.id}>
                <Card
                  hoverable
                  onClick={() => goToCourses({ categoryId: cat.id })}
                  styles={{ body: { padding: "18px 14px", textAlign: "center" } }}
                >
                  <Flex
                    align="center"
                    justify="center"
                    style={{
                      width: 40,
                      height: 40,
                      borderRadius: 10,
                      background: "#EEF0FE",
                      color: BRAND.primary,
                      fontSize: 18,
                      margin: "0 auto 10px",
                    }}
                  >
                    {categoryIcon(cat.name)}
                  </Flex>
                  <Typography.Text strong>{cat.name}</Typography.Text>
                </Card>
              </Col>
            ))}
          </Row>
        </div>
      )}

      {/* Featured courses */}
      <CourseRow
        title="Khóa học nổi bật"
        courses={featured?.content}
        isLoading={isFeaturedLoading}
        ownedCourseIds={ownedCourseIds}
      />

      {/* Per-category rows */}
      {rowCategories.map((cat, i) => (
        <CourseRow
          key={cat.id}
          title={`Khóa học ${cat.name}`}
          viewAllParams={{ categoryId: cat.id }}
          courses={categoryRowQueries[i]?.data?.content}
          isLoading={categoryRowQueries[i]?.isLoading ?? false}
          ownedCourseIds={ownedCourseIds}
        />
      ))}

      {/* Value props */}
      <div style={{ marginBottom: 40 }}>
        <Typography.Title level={4} style={{ marginBottom: 16 }}>
          Vì sao chọn EduHub
        </Typography.Title>
        <Row gutter={[16, 16]}>
          {VALUE_PROPS.map((item) => (
            <Col xs={24} sm={8} key={item.title}>
              <Card styles={{ body: { padding: 20 } }}>
                <Flex
                  align="center"
                  justify="center"
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: 12,
                    background: "#EEF0FE",
                    color: BRAND.primary,
                    fontSize: 20,
                    marginBottom: 12,
                  }}
                >
                  {item.icon}
                </Flex>
                <Typography.Title level={5} style={{ marginTop: 0, marginBottom: 6 }}>
                  {item.title}
                </Typography.Title>
                <Typography.Text type="secondary">{item.description}</Typography.Text>
              </Card>
            </Col>
          ))}
        </Row>
      </div>

      {/* CTA */}
      <div
        style={{
          background: "#fff",
          border: `1px solid #EEF0F6`,
          borderRadius: 20,
          padding: "36px 32px",
          textAlign: "center",
        }}
      >
        <RocketOutlined style={{ fontSize: 32, color: BRAND.primary, marginBottom: 12 }} />
        <Typography.Title level={3} style={{ marginTop: 0, marginBottom: 8 }}>
          Sẵn sàng bắt đầu học?
        </Typography.Title>
        <Typography.Paragraph type="secondary" style={{ marginBottom: 20 }}>
          {isAuthenticated
            ? "Tiếp tục hành trình học tập của bạn ngay hôm nay."
            : "Tạo tài khoản miễn phí và bắt đầu học ngay hôm nay."}
        </Typography.Paragraph>
        {isAuthenticated ? (
          <Button type="primary" size="large" icon={<TeamOutlined />} onClick={() => navigate("/learning")}>
            Vào học tập của tôi
          </Button>
        ) : (
          <Space size={12}>
            <Button type="primary" size="large" onClick={() => navigate("/register")}>
              Đăng ký ngay
            </Button>
            <Button size="large" onClick={() => navigate("/login")}>
              Đăng nhập
            </Button>
          </Space>
        )}
      </div>
    </div>
  );
}
