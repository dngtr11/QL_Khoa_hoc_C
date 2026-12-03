import { TrophyOutlined } from "@ant-design/icons";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import {
  Alert,
  Button,
  Card,
  Col,
  Empty,
  Progress,
  Row,
  Skeleton,
  Space,
  Statistic,
  Table,
  Tag,
  Typography,
} from "antd";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Link, useNavigate } from "react-router-dom";
import { useAuthStore } from "../../store/authStore";
import { formatCurrencyVnd } from "../../utils/format";
import { getAdminDashboard, getInstructorDashboard, getStudentDashboard } from "./dashboardApi";
import DashboardFilterBar from "./DashboardFilterBar";
import {
  DEFAULT_DASHBOARD_FILTER,
  GROUP_BY_LABELS,
  formatPeriodLabel,
  formatRangeLabel,
  toFilterParams,
  type DashboardFilter,
} from "./dashboardFilter";
import type { InstructorCourseStat, RevenueGroupBy, RevenuePoint } from "./types";

const STATUS_COLORS: Record<string, string> = {
  PUBLISHED: "green",
  DRAFT: "default",
  PENDING_REVIEW: "gold",
  REJECTED: "red",
  ARCHIVED: "default",
};

const ENROLLMENT_STATUS_LABELS: Record<string, string> = {
  ACTIVE: "Đang học",
  COMPLETED: "Đã hoàn thành",
  CANCELLED: "Đã hủy",
};

const COURSES_PAGE_SIZE = 5;

function formatAxisVnd(value: number): string {
  if (Math.abs(value) >= 1_000_000_000) return `${(value / 1_000_000_000).toFixed(1)} tỷ`;
  if (Math.abs(value) >= 1_000_000) return `${(value / 1_000_000).toFixed(0)} tr`;
  if (Math.abs(value) >= 1_000) return `${(value / 1_000).toFixed(0)} k`;
  return `${value}`;
}

function formatRating(rating: number | null): string {
  return rating !== null ? rating.toFixed(1) : "—";
}

function formatReviewCount(count: number | null): number {
  return count ?? 0;
}

function formatHours(totalSeconds: number): string {
  const hours = totalSeconds / 3600;
  return hours >= 1 ? `${hours.toFixed(1)} giờ` : `${Math.round(totalSeconds / 60)} phút`;
}

function RevenueChart({ data, groupBy }: { data: RevenuePoint[]; groupBy: RevenueGroupBy }) {
  const chartData = data.map((item) => ({
    period: formatPeriodLabel(item.period, groupBy),
    revenue: item.revenue,
  }));

  if (chartData.every((item) => item.revenue === 0)) {
    return <Typography.Text type="secondary">Chưa có dữ liệu doanh thu.</Typography.Text>;
  }

  return (
    <ResponsiveContainer width="100%" height={280}>
      <BarChart data={chartData} margin={{ top: 8, right: 8, left: 8, bottom: 8 }}>
        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
        <XAxis dataKey="period" tick={{ fontSize: 12, fill: "#8c8c8c" }} axisLine={{ stroke: "#d9d9d9" }} tickLine={false} />
        <YAxis
          tick={{ fontSize: 12, fill: "#8c8c8c" }}
          axisLine={false}
          tickLine={false}
          width={64}
          tickFormatter={formatAxisVnd}
        />
        <Tooltip formatter={(value) => formatCurrencyVnd(Number(value))} labelStyle={{ color: "#262626" }} />
        <Bar dataKey="revenue" name="Doanh thu" fill="#1677ff" radius={[4, 4, 0, 0]} maxBarSize={48} />
      </BarChart>
    </ResponsiveContainer>
  );
}

function DashboardHeader({
  title,
  filter,
  onFilterChange,
}: {
  title: ReactNode;
  filter: DashboardFilter;
  onFilterChange: (next: DashboardFilter) => void;
}) {
  return (
    <Row justify="space-between" align="middle" gutter={[16, 8]} style={{ marginBottom: 16 }}>
      <Col>
        <Typography.Title level={4} style={{ margin: 0 }}>
          {title}
        </Typography.Title>
      </Col>
      <Col>
        <DashboardFilterBar value={filter} onChange={onFilterChange} />
      </Col>
    </Row>
  );
}

function periodSuffix(filter: DashboardFilter): string {
  return filter.range ? "trong kỳ" : "(toàn thời gian)";
}

function revenueChartTitle(groupBy: RevenueGroupBy, fromDate: string, toDate: string): string {
  return `Doanh thu theo ${GROUP_BY_LABELS[groupBy]} (${formatRangeLabel(fromDate, toDate)})`;
}

function AdminDashboardView() {
  const [filter, setFilter] = useState<DashboardFilter>(DEFAULT_DASHBOARD_FILTER);
  const params = toFilterParams(filter);
  const { data, isLoading, isError, isFetching } = useQuery({
    queryKey: ["dashboard", "admin", params],
    queryFn: () => getAdminDashboard(params),
    placeholderData: keepPreviousData,
  });

  if (isLoading) return <Skeleton active />;
  if (isError || !data) {
    return <Alert type="error" message="Không thể tải dữ liệu thống kê." />;
  }

  return (
    <div>
      <DashboardHeader title="Tổng quan quản trị" filter={filter} onFilterChange={setFilter} />
      {data.financialDataIssues > 0 && (
        <Alert
          type="warning"
          showIcon
          message={`${data.financialDataIssues} giao dịch có số tiền hoặc phân chia 70/30 chưa khớp. Vui lòng kiểm tra trong Đơn hàng & giao dịch.`}
          style={{ marginBottom: 16 }}
        />
      )}
      <Row gutter={[16, 16]} style={{ opacity: isFetching ? 0.6 : 1 }}>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic title={`Tổng giao dịch ${periodSuffix(filter)}`} value={formatCurrencyVnd(data.totalRevenue)} />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic title={`Nền tảng thực nhận ${periodSuffix(filter)}`} value={formatCurrencyVnd(data.platformRevenue)} />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic title={`Chia cho giảng viên ${periodSuffix(filter)}`} value={formatCurrencyVnd(data.instructorEarnings)} />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic title="Giá trị đơn trung bình" value={formatCurrencyVnd(data.averageOrderValue)} />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic title={`Đơn hàng đã thanh toán ${periodSuffix(filter)}`} value={data.totalOrders} />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic title="Đơn đang chờ" value={data.pendingOrders} valueStyle={{ color: "#D97706" }} />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic title="Đơn thất bại" value={data.failedOrders} valueStyle={{ color: "#DC2626" }} />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic title="Đơn đã hủy" value={data.cancelledOrders} />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic title="Học viên" value={data.totalStudents} />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic title="Giảng viên" value={data.totalInstructors} />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic title="Tổng khóa học" value={data.totalCourses} />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic title="Khóa học đã xuất bản" value={data.publishedCourses} />
          </Card>
        </Col>
      </Row>

      <Card title={revenueChartTitle(data.groupBy, data.fromDate, data.toDate)} style={{ marginTop: 16 }}>
        <RevenueChart data={data.revenueSeries} groupBy={data.groupBy} />
      </Card>

      <Card title="Khóa học nổi bật" style={{ marginTop: 16 }}>
        <Table
          rowKey="courseId"
          dataSource={data.topCourses}
          pagination={false}
          columns={[
            { title: "Khóa học", dataIndex: "title" },
            { title: "Học viên", dataIndex: "totalStudents", width: 120 },
            {
              title: `Doanh thu ${periodSuffix(filter)}`,
              dataIndex: "revenue",
              width: 180,
              render: (value: number) => formatCurrencyVnd(value),
            },
            {
              title: "Đánh giá",
              dataIndex: "ratingAvg",
              width: 100,
              render: (value: number | null) => formatRating(value),
            },
          ]}
          locale={{ emptyText: "Chưa có dữ liệu" }}
        />
      </Card>
    </div>
  );
}

function InstructorDashboardView() {
  const [filter, setFilter] = useState<DashboardFilter>(DEFAULT_DASHBOARD_FILTER);
  const params = toFilterParams(filter);
  const { data, isLoading, isError, isFetching } = useQuery({
    queryKey: ["dashboard", "instructor", params],
    queryFn: () => getInstructorDashboard(params),
    placeholderData: keepPreviousData,
  });

  if (isLoading) return <Skeleton active />;
  if (isError || !data) {
    return <Alert type="error" message="Không thể tải dữ liệu thống kê." />;
  }

  return (
    <div>
      <DashboardHeader title="Tổng quan giảng viên" filter={filter} onFilterChange={setFilter} />
      <Row gutter={[16, 16]} style={{ opacity: isFetching ? 0.6 : 1 }}>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic title={`Doanh thu ${periodSuffix(filter)}`} value={formatCurrencyVnd(data.totalRevenue)} />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic
              title={`Thực nhận ${periodSuffix(filter)} (sau chiết khấu)`}
              value={formatCurrencyVnd(data.netEarnings)}
              valueStyle={{ color: "#16A34A" }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic title="Học viên" value={data.totalStudents} />
          </Card>
        </Col>
        <Col xs={24} sm={12} lg={6}>
          <Card>
            <Statistic title="Khóa học" value={data.totalCourses} />
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
        <Col xs={24} lg={16}>
          <Card title={revenueChartTitle(data.groupBy, data.fromDate, data.toDate)} style={{ height: "100%" }}>
            <RevenueChart data={data.revenueSeries} groupBy={data.groupBy} />
          </Card>
        </Col>
        <Col xs={24} lg={8}>
          <Card title="Tỉ lệ hoàn thành trung bình" style={{ height: "100%" }}>
            <Space direction="vertical" align="center" style={{ width: "100%", padding: "12px 0" }}>
              <Progress
                type="circle"
                percent={Math.round(data.avgCompletionRate)}
                size={120}
                strokeColor="#4F46E5"
              />
              <Typography.Text type="secondary" style={{ textAlign: "center" }}>
                Trung bình phần trăm hoàn thành của học viên trên tất cả khóa học của bạn
              </Typography.Text>
            </Space>
          </Card>
        </Col>
      </Row>

      {data.topCourse && (
        <Card style={{ marginTop: 16, background: "linear-gradient(135deg,#EEF2FF 0%,#F5F3FF 100%)" }}>
          <Space align="center" size={16}>
            <div
              style={{
                width: 48,
                height: 48,
                borderRadius: 12,
                background: "#4F46E5",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}
            >
              <TrophyOutlined style={{ color: "#fff", fontSize: 22 }} />
            </div>
            <div>
              <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                Khóa học nổi bật của bạn
              </Typography.Text>
              <Typography.Title level={5} style={{ margin: "2px 0" }}>
                {data.topCourse.title}
              </Typography.Title>
              <Space size={16}>
                <Typography.Text>{formatCurrencyVnd(data.topCourse.revenue)}</Typography.Text>
                <Typography.Text type="secondary">
                  {data.topCourse.totalStudents} học viên
                </Typography.Text>
                <Typography.Text type="secondary">
                  ★ {formatRating(data.topCourse.ratingAvg)} ({formatReviewCount(data.topCourse.totalReviews)})
                </Typography.Text>
              </Space>
            </div>
          </Space>
        </Card>
      )}

      <Card title="Khóa học của tôi" style={{ marginTop: 16 }}>
        <Table
          rowKey="courseId"
          dataSource={data.courses}
          pagination={data.courses.length > COURSES_PAGE_SIZE ? { pageSize: COURSES_PAGE_SIZE } : false}
          columns={[
            { title: "Khóa học", dataIndex: "title" },
            {
              title: "Trạng thái",
              dataIndex: "status",
              width: 140,
              render: (status: string) => <Tag color={STATUS_COLORS[status] ?? "default"}>{status}</Tag>,
            },
            { title: "Học viên", dataIndex: "totalStudents", width: 100 },
            {
              title: `Doanh thu ${periodSuffix(filter)}`,
              dataIndex: "revenue",
              width: 180,
              render: (value: number) => formatCurrencyVnd(value),
            },
            {
              title: "Đánh giá",
              dataIndex: "ratingAvg",
              width: 100,
              render: (value: number | null, record: InstructorCourseStat) =>
                `${formatRating(value)} (${formatReviewCount(record.totalReviews)})`,
            },
          ]}
          locale={{
            emptyText: (
              <Empty description="Bạn chưa có khóa học nào">
                <Link to="/courses/new">
                  <Button type="primary">Tạo khóa học đầu tiên</Button>
                </Link>
              </Empty>
            ),
          }}
        />
      </Card>
    </div>
  );
}

function StudentDashboardView({ name }: { name: string }) {
  const navigate = useNavigate();
  const { data, isLoading, isError } = useQuery({
    queryKey: ["dashboard", "student"],
    queryFn: getStudentDashboard,
  });

  if (isLoading) return <Skeleton active />;
  if (isError || !data) {
    return <Alert type="error" message="Không thể tải dữ liệu thống kê." />;
  }

  if (data.totalEnrolledCourses === 0) {
    return (
      <div>
        <Typography.Title level={4}>Xin chào, {name}</Typography.Title>
        <Card>
          <Empty description="Bạn chưa đăng ký khóa học nào">
            <Button type="primary" onClick={() => navigate("/courses")}>
              Khám phá khóa học
            </Button>
          </Empty>
        </Card>
      </div>
    );
  }

  return (
    <div>
      <Typography.Title level={4}>Xin chào, {name}</Typography.Title>
      <Row gutter={[16, 16]}>
        <Col xs={12} lg={6}>
          <Card>
            <Statistic title="Khóa học đã đăng ký" value={data.totalEnrolledCourses} />
          </Card>
        </Col>
        <Col xs={12} lg={6}>
          <Card>
            <Statistic
              title="Đã hoàn thành"
              value={data.completedCourses}
              valueStyle={{ color: "#16A34A" }}
            />
          </Card>
        </Col>
        <Col xs={12} lg={6}>
          <Card>
            <Statistic title="Đang học" value={data.inProgressCourses} valueStyle={{ color: "#4F46E5" }} />
          </Card>
        </Col>
        <Col xs={12} lg={6}>
          <Card>
            <Statistic title="Bài học đã hoàn thành" value={data.totalLessonsCompleted} />
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
        <Col xs={24} lg={8}>
          <Card title="Tiến độ trung bình" style={{ height: "100%" }}>
            <Space direction="vertical" align="center" style={{ width: "100%", padding: "12px 0" }}>
              <Progress
                type="circle"
                percent={Math.round(data.avgProgressPercent)}
                size={120}
                strokeColor="#4F46E5"
              />
              <Typography.Text type="secondary">Trên tất cả khóa học đang học</Typography.Text>
            </Space>
          </Card>
        </Col>
        <Col xs={24} lg={8}>
          <Card title="Thời gian đã học" style={{ height: "100%" }}>
            <Space direction="vertical" align="center" style={{ width: "100%", padding: "24px 0" }}>
              <Typography.Title level={2} style={{ margin: 0, color: "#4F46E5" }}>
                {formatHours(data.totalWatchedSeconds)}
              </Typography.Title>
              <Typography.Text type="secondary">Tổng thời lượng video đã xem</Typography.Text>
            </Space>
          </Card>
        </Col>
        <Col xs={24} lg={8}>
          <Card title="Kết quả làm bài quiz" style={{ height: "100%" }}>
            <Space direction="vertical" align="center" style={{ width: "100%", padding: "24px 0" }}>
              <Typography.Title level={2} style={{ margin: 0, color: "#4F46E5" }}>
                {data.avgQuizScore !== null ? `${data.avgQuizScore.toFixed(1)} điểm` : "—"}
              </Typography.Title>
              <Typography.Text type="secondary">
                Điểm trung bình trên {data.totalQuizzesTaken} bài quiz đã làm
              </Typography.Text>
            </Space>
          </Card>
        </Col>
      </Row>

      <Card title="Tiến độ theo khóa học" style={{ marginTop: 16 }}>
        <Table
          rowKey="courseId"
          dataSource={data.courseProgress}
          pagination={data.courseProgress.length > COURSES_PAGE_SIZE ? { pageSize: COURSES_PAGE_SIZE } : false}
          onRow={(record) => ({
            style: { cursor: "pointer" },
            onClick: () => navigate(`/learning/${record.courseId}`),
          })}
          columns={[
            { title: "Khóa học", dataIndex: "title" },
            {
              title: "Trạng thái",
              dataIndex: "status",
              width: 140,
              render: (status: string) => (
                <Tag color={status === "COMPLETED" ? "green" : status === "CANCELLED" ? "default" : "blue"}>
                  {ENROLLMENT_STATUS_LABELS[status] ?? status}
                </Tag>
              ),
            },
            {
              title: "Tiến độ",
              dataIndex: "progressPercent",
              render: (value: number, record) => (
                <Progress percent={value} size="small" status={record.status === "COMPLETED" ? "success" : "active"} />
              ),
            },
          ]}
        />
      </Card>
    </div>
  );
}

export default function DashboardPage() {
  const user = useAuthStore((s) => s.user);
  const roles = user?.roles ?? [];
  const name = user?.fullName ?? user?.username ?? "";

  if (roles.includes("ADMIN")) {
    return <AdminDashboardView />;
  }

  if (roles.includes("INSTRUCTOR")) {
    return <InstructorDashboardView />;
  }

  return <StudentDashboardView name={name} />;
}
