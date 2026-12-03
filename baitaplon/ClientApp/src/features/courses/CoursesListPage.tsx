import {
  SafetyCertificateOutlined,
  SearchOutlined,
  TeamOutlined,
  ThunderboltOutlined,
} from "@ant-design/icons";
import { useQuery } from "@tanstack/react-query";
import {
  Alert,
  Col,
  Empty,
  Flex,
  Input,
  InputNumber,
  Pagination,
  Row,
  Select,
  Skeleton,
  Space,
  Typography,
} from "antd";
import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { getCategories } from "../admin/categoriesApi";
import { getMyEnrollments } from "../learning/learningApi";
import { useDebouncedValue } from "../../hooks/useDebouncedValue";
import { useAuthStore } from "../../store/authStore";
import { BRAND } from "../../theme";
import CourseCard from "./CourseCard";
import { getCourses } from "./coursesApi";
import { COURSE_LEVEL_LABELS, COURSE_LEVELS, type CourseLevel } from "./types";

const PAGE_SIZE = 12;

export default function CoursesListPage() {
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
  // Initial filter values may arrive via URL query params (e.g. a category
  // card or the search box on the homepage linking straight into a filtered
  // view) — read once on mount, then filtering behaves as normal local state.
  const [urlSearchParams] = useSearchParams();
  const [keyword, setKeyword] = useState(urlSearchParams.get("keyword") ?? "");
  const [categoryId, setCategoryId] = useState<number | undefined>(() => {
    const raw = urlSearchParams.get("categoryId");
    return raw ? Number(raw) : undefined;
  });
  const [level, setLevel] = useState<CourseLevel | undefined>(undefined);
  const [minPrice, setMinPrice] = useState<number | undefined>(undefined);
  const [maxPrice, setMaxPrice] = useState<number | undefined>(undefined);
  const [pageNumber, setPageNumber] = useState(1);

  const debouncedKeyword = useDebouncedValue(keyword, 400);

  const { data: categories } = useQuery({
    queryKey: ["categories"],
    queryFn: getCategories,
  });

  const searchParams = useMemo(
    () => ({
      keyword: debouncedKeyword || undefined,
      categoryId,
      minPrice,
      maxPrice,
      level,
      pageNumber,
      pageSize: PAGE_SIZE,
    }),
    [debouncedKeyword, categoryId, minPrice, maxPrice, level, pageNumber]
  );

  const { data, isLoading, isError } = useQuery({
    queryKey: ["courses", searchParams],
    queryFn: () => getCourses(searchParams),
  });

  const categoryOptions = useMemo(
    () => (categories ?? []).map((c) => ({ label: c.name, value: c.id })),
    [categories]
  );

  return (
    <div>
      {/* Hero */}
      <div
        style={{
          background: `linear-gradient(120deg, ${BRAND.siderBg} 0%, ${BRAND.primary} 100%)`,
          borderRadius: 20,
          padding: "40px 32px",
          marginBottom: 24,
          color: "#fff",
        }}
      >
        <Typography.Title level={2} style={{ color: "#fff", marginTop: 0, marginBottom: 8 }}>
          Học kỹ năng mới, đúng lộ trình của bạn
        </Typography.Title>
        <Typography.Paragraph style={{ color: "rgba(255,255,255,0.82)", fontSize: 15, maxWidth: 560 }}>
          Hàng trăm bài giảng video, tài liệu và bài kiểm tra từ đội ngũ giảng viên giàu kinh nghiệm —
          học mọi lúc, theo dõi tiến độ rõ ràng.
        </Typography.Paragraph>
        <Flex align="center" justify="space-between" wrap gap={16} style={{ marginTop: 8 }}>
          <Space size={24} wrap>
            <Space size={8}>
              <TeamOutlined /> <Typography.Text style={{ color: "#fff" }}>Học viên thực tế</Typography.Text>
            </Space>
            <Space size={8}>
              <SafetyCertificateOutlined />{" "}
              <Typography.Text style={{ color: "#fff" }}>Chứng nhận hoàn thành</Typography.Text>
            </Space>
            <Space size={8}>
              <ThunderboltOutlined />{" "}
              <Typography.Text style={{ color: "#fff" }}>Học theo tiến độ riêng</Typography.Text>
            </Space>
          </Space>
          <Input.Search
            size="large"
            allowClear
            placeholder="Bạn muốn học gì hôm nay? (ví dụ: React, Python, thiết kế...)"
            prefix={<SearchOutlined style={{ color: "#9CA3AF" }} />}
            style={{ maxWidth: 480, width: "100%" }}
            value={keyword}
            onChange={(e) => {
              setKeyword(e.target.value);
              setPageNumber(1);
            }}
          />
        </Flex>
      </div>

      <Flex align="center" justify="space-between" wrap style={{ marginBottom: 16 }} gap={12}>
        <Typography.Title level={4} style={{ margin: 0 }}>
          {data ? `${data.totalElements} khóa học` : "Danh sách khóa học"}
        </Typography.Title>
        <Space wrap>
          <Select
            allowClear
            placeholder="Danh mục"
            style={{ width: 180 }}
            options={categoryOptions}
            value={categoryId}
            onChange={(value) => {
              setCategoryId(value);
              setPageNumber(1);
            }}
          />
          <Select
            allowClear
            placeholder="Trình độ"
            style={{ width: 160 }}
            options={COURSE_LEVELS.map((l) => ({ label: COURSE_LEVEL_LABELS[l], value: l }))}
            value={level}
            onChange={(value) => {
              setLevel(value);
              setPageNumber(1);
            }}
          />
          <InputNumber
            placeholder="Giá từ"
            min={0}
            style={{ width: 120 }}
            value={minPrice}
            onChange={(value) => {
              setMinPrice(value ?? undefined);
              setPageNumber(1);
            }}
          />
          <InputNumber
            placeholder="Giá đến"
            min={0}
            style={{ width: 120 }}
            value={maxPrice}
            onChange={(value) => {
              setMaxPrice(value ?? undefined);
              setPageNumber(1);
            }}
          />
        </Space>
      </Flex>

      {isError && (
        <Alert
          type="error"
          message="Không thể tải danh sách khóa học."
          style={{ marginBottom: 16 }}
        />
      )}

      {isLoading ? (
        <Skeleton active />
      ) : (data?.content.length ?? 0) === 0 ? (
        <Empty description="Không tìm thấy khóa học phù hợp" style={{ padding: "48px 0" }} />
      ) : (
        <Row gutter={[20, 20]}>
          {data!.content.map((course) => (
            <Col xs={24} sm={12} md={8} lg={6} key={course.id} style={{ display: "flex" }}>
              <CourseCard course={course} owned={isStudent && ownedCourseIds.has(course.id)} />
            </Col>
          ))}
        </Row>
      )}

      {data && data.totalElements > PAGE_SIZE && (
        <div style={{ marginTop: 24, textAlign: "right" }}>
          <Pagination
            current={pageNumber}
            pageSize={PAGE_SIZE}
            total={data.totalElements}
            showSizeChanger={false}
            onChange={(page) => setPageNumber(page)}
          />
        </div>
      )}
    </div>
  );
}
