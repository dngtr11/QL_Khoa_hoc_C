import { ArrowLeftOutlined, SearchOutlined, TeamOutlined } from "@ant-design/icons";
import { useQuery } from "@tanstack/react-query";
import { Alert, Avatar, Card, Empty, Input, Progress, Skeleton, Space, Table, Tag, Typography } from "antd";
import { useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { BRAND } from "../../theme";
import { ENROLLMENT_STATUS_LABELS, type EnrollmentStatus } from "../learning/types";
import { getCourse, getCourseStudents } from "./coursesApi";
import type { CourseStudentResponse } from "./types";

const PAGE_SIZE = 10;

const STATUS_COLORS: Record<EnrollmentStatus, string> = {
  ACTIVE: "blue",
  COMPLETED: "green",
  CANCELLED: "default",
};

function formatDate(value: string | null): string {
  if (!value) return "—";
  return new Date(value).toLocaleDateString("vi-VN");
}

export default function CourseStudentsPage() {
  const { id } = useParams<{ id: string }>();
  const courseId = id ? Number(id) : undefined;
  const [pageNumber, setPageNumber] = useState(1);
  const [keyword, setKeyword] = useState("");

  const { data: course, isLoading: isCourseLoading } = useQuery({
    queryKey: ["course", courseId],
    queryFn: () => getCourse(courseId!),
    enabled: courseId !== undefined,
  });

  const { data, isLoading, isError } = useQuery({
    queryKey: ["course-students", courseId, pageNumber],
    queryFn: () => getCourseStudents(courseId!, { pageNumber, pageSize: PAGE_SIZE }),
    enabled: courseId !== undefined,
  });

  const filteredStudents = useMemo(() => {
    const list = data?.content ?? [];
    const q = keyword.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (s) =>
        s.studentName.toLowerCase().includes(q) || (s.studentEmail ?? "").toLowerCase().includes(q)
    );
  }, [data, keyword]);

  return (
    <div>
      <Link
        to="/my-courses"
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: 6,
          color: "#667085",
          fontSize: 13,
          marginBottom: 12,
        }}
      >
        <ArrowLeftOutlined /> Khóa học của tôi
      </Link>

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
          <TeamOutlined style={{ color: "#fff", fontSize: 18 }} />
        </div>
        <div>
          <Typography.Title level={4} style={{ margin: 0 }}>
            {isCourseLoading ? <Skeleton.Input active size="small" /> : course?.title ?? "Học viên"}
          </Typography.Title>
          <Typography.Text type="secondary">
            {data ? `${data.totalElements} học viên` : "Danh sách học viên"}
          </Typography.Text>
        </div>
      </div>

      {isError && (
        <Alert
          type="error"
          message="Không thể tải danh sách học viên."
          style={{ marginBottom: 16 }}
        />
      )}

      <Card
        styles={{ body: { padding: "16px 0 0" } }}
        title={
          <Input
            allowClear
            placeholder="Tìm theo tên hoặc email..."
            prefix={<SearchOutlined style={{ color: "#98A2B3" }} />}
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            style={{ maxWidth: 320 }}
          />
        }
      >
        <Table
          rowKey="studentId"
          loading={isLoading}
          dataSource={filteredStudents}
          scroll={{ x: 800 }}
          locale={{
            emptyText: (
              <Empty
                description={keyword ? "Không tìm thấy học viên phù hợp" : "Chưa có học viên nào đăng ký"}
              />
            ),
          }}
          pagination={
            data && data.totalElements > PAGE_SIZE
              ? {
                  current: pageNumber,
                  pageSize: PAGE_SIZE,
                  total: data.totalElements,
                  onChange: setPageNumber,
                  showSizeChanger: false,
                }
              : false
          }
          columns={[
            {
              title: "Học viên",
              dataIndex: "studentName",
              render: (name: string, record: CourseStudentResponse) => (
                <Space>
                  <Avatar style={{ background: BRAND.primary, flexShrink: 0 }}>
                    {name.charAt(0).toUpperCase()}
                  </Avatar>
                  <Space direction="vertical" size={0}>
                    <Typography.Text strong>{name}</Typography.Text>
                    <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                      {record.studentEmail ?? "—"}
                    </Typography.Text>
                  </Space>
                </Space>
              ),
            },
            {
              title: "Trạng thái",
              dataIndex: "enrollmentStatus",
              render: (status: EnrollmentStatus) => (
                <Tag color={STATUS_COLORS[status] ?? "default"}>
                  {ENROLLMENT_STATUS_LABELS[status] ?? status}
                </Tag>
              ),
            },
            {
              title: "Tiến độ",
              dataIndex: "progressPercent",
              width: 200,
              render: (progressPercent: number | null) => (
                <Progress percent={Math.round(progressPercent ?? 0)} size="small" />
              ),
            },
            {
              title: "Ngày đăng ký",
              dataIndex: "enrolledAt",
              render: (value: string) => formatDate(value),
            },
            {
              title: "Ngày hoàn thành",
              dataIndex: "completedAt",
              render: (value: string | null) => formatDate(value),
            },
          ]}
        />
      </Card>
    </div>
  );
}
