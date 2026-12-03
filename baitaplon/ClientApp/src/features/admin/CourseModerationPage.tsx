import {
  CheckOutlined,
  CloseCircleOutlined,
  CloseOutlined,
  FileSearchOutlined,
  ReadOutlined,
} from "@ant-design/icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Alert,
  Button,
  Card,
  Empty,
  Input,
  Modal,
  Popconfirm,
  Space,
  Table,
  Tabs,
  Tooltip,
  Typography,
  message,
} from "antd";
import { useState } from "react";
import PageHeader from "../../components/PageHeader";
import { getErrorMessage } from "../../utils/error";
import { formatCurrencyVnd } from "../../utils/format";
import { getPendingReviewCourses, getRejectedCourses, updateCourseStatus } from "../courses/coursesApi";
import { COURSE_LEVEL_LABELS, type CourseResponse } from "../courses/types";

const PAGE_SIZE = 10;

// Backend ErrorCode "03" (INPUT_INVALID) khi Admin từ chối mà không nhập lý do.
const REJECT_ERROR_MESSAGES: Record<string, string> = {
  "03": "Vui lòng nhập lý do từ chối.",
};

function CourseCell({ course }: { course: CourseResponse }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
      <div
        style={{
          width: 48,
          height: 36,
          borderRadius: 6,
          overflow: "hidden",
          flexShrink: 0,
          background: course.thumbnailUrl ? undefined : "#EEF0F6",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {course.thumbnailUrl ? (
          <img
            src={course.thumbnailUrl}
            alt={course.title}
            style={{ width: "100%", height: "100%", objectFit: "cover" }}
          />
        ) : (
          <ReadOutlined style={{ color: "#98A2B3" }} />
        )}
      </div>
      <div style={{ minWidth: 0 }}>
        <Typography.Text strong ellipsis style={{ display: "block", maxWidth: 260 }}>
          {course.title}
        </Typography.Text>
        <Typography.Text type="secondary" style={{ fontSize: 12 }}>
          {course.categoryName}
        </Typography.Text>
      </div>
    </div>
  );
}

function PendingReviewTab() {
  const queryClient = useQueryClient();
  const [pageNumber, setPageNumber] = useState(1);
  const [rejecting, setRejecting] = useState<CourseResponse | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [rejectError, setRejectError] = useState<string | null>(null);

  const { data, isLoading, isError } = useQuery({
    queryKey: ["pending-review-courses", pageNumber],
    queryFn: () => getPendingReviewCourses({ pageNumber, pageSize: PAGE_SIZE }),
  });

  const approveMutation = useMutation({
    mutationFn: (id: number) => updateCourseStatus(id, "PUBLISHED"),
    onSuccess: () => {
      message.success("Đã duyệt khóa học");
      queryClient.invalidateQueries({ queryKey: ["pending-review-courses"] });
    },
    onError: () => message.error("Duyệt khóa học thất bại. Vui lòng thử lại."),
  });

  const rejectMutation = useMutation({
    mutationFn: ({ id, reason }: { id: number; reason: string }) =>
      updateCourseStatus(id, "DRAFT", reason),
    onSuccess: () => {
      message.success("Đã từ chối khóa học");
      queryClient.invalidateQueries({ queryKey: ["pending-review-courses"] });
      queryClient.invalidateQueries({ queryKey: ["rejected-courses"] });
      setRejecting(null);
      setRejectReason("");
    },
    onError: (error) => {
      setRejectError(getErrorMessage(error, "Từ chối thất bại. Vui lòng thử lại.", REJECT_ERROR_MESSAGES));
    },
  });

  return (
    <>
      {isError && (
        <Alert
          type="error"
          message="Không thể tải danh sách khóa học chờ duyệt."
          style={{ marginBottom: 16 }}
        />
      )}

      <Card styles={{ body: { padding: 0 } }}>
        <Table
          rowKey="id"
          loading={isLoading}
          dataSource={data?.content ?? []}
          scroll={{ x: 900 }}
          pagination={{
            current: pageNumber,
            pageSize: PAGE_SIZE,
            total: data?.totalElements ?? 0,
            onChange: setPageNumber,
            showSizeChanger: false,
          }}
          locale={{ emptyText: <Empty description="Không có khóa học nào đang chờ duyệt" /> }}
          columns={[
            {
              title: "Khóa học",
              key: "course",
              render: (_: unknown, record: CourseResponse) => <CourseCell course={record} />,
            },
            { title: "Giảng viên", dataIndex: "instructorName", width: 160 },
            {
              title: "Trình độ",
              dataIndex: "level",
              width: 120,
              render: (level: CourseResponse["level"]) => COURSE_LEVEL_LABELS[level],
            },
            {
              title: "Giá",
              dataIndex: "price",
              width: 120,
              render: (price: number) => formatCurrencyVnd(price),
            },
            {
              title: "Thao tác",
              key: "actions",
              width: 200,
              render: (_: unknown, record: CourseResponse) => (
                <Space>
                  <Popconfirm
                    title="Duyệt khóa học này?"
                    okText="Duyệt"
                    cancelText="Hủy"
                    onConfirm={() => approveMutation.mutate(record.id)}
                  >
                    <Button size="small" type="primary" icon={<CheckOutlined />} loading={approveMutation.isPending}>
                      Duyệt
                    </Button>
                  </Popconfirm>
                  <Button
                    size="small"
                    danger
                    icon={<CloseOutlined />}
                    onClick={() => {
                      setRejectError(null);
                      setRejectReason("");
                      setRejecting(record);
                    }}
                  >
                    Từ chối
                  </Button>
                </Space>
              ),
            },
          ]}
        />
      </Card>

      <Modal
        title="Từ chối khóa học"
        open={!!rejecting}
        onCancel={() => setRejecting(null)}
        onOk={() => {
          if (!rejecting) return;
          if (!rejectReason.trim()) {
            setRejectError("Vui lòng nhập lý do từ chối");
            return;
          }
          rejectMutation.mutate({ id: rejecting.id, reason: rejectReason.trim() });
        }}
        confirmLoading={rejectMutation.isPending}
        okText="Từ chối"
        okButtonProps={{ danger: true }}
        cancelText="Hủy"
        destroyOnHidden
      >
        {rejectError && <Alert type="error" message={rejectError} style={{ marginBottom: 16 }} />}
        <Typography.Paragraph>
          Vui lòng nhập lý do từ chối khóa học <strong>{rejecting?.title}</strong> — giảng viên sẽ
          thấy lý do này để chỉnh sửa và nộp duyệt lại.
        </Typography.Paragraph>
        <Input.TextArea
          rows={3}
          value={rejectReason}
          onChange={(e) => setRejectReason(e.target.value)}
          placeholder="VD: Nội dung mô tả chưa rõ ràng, cần bổ sung bài học..."
        />
      </Modal>
    </>
  );
}

function RejectedTab() {
  const [pageNumber, setPageNumber] = useState(1);

  const { data, isLoading, isError } = useQuery({
    queryKey: ["rejected-courses", pageNumber],
    queryFn: () => getRejectedCourses({ pageNumber, pageSize: PAGE_SIZE }),
  });

  return (
    <>
      {isError && (
        <Alert
          type="error"
          message="Không thể tải danh sách khóa học đã từ chối."
          style={{ marginBottom: 16 }}
        />
      )}

      <Card styles={{ body: { padding: 0 } }}>
        <Table
          rowKey="id"
          loading={isLoading}
          dataSource={data?.content ?? []}
          scroll={{ x: 900 }}
          pagination={{
            current: pageNumber,
            pageSize: PAGE_SIZE,
            total: data?.totalElements ?? 0,
            onChange: setPageNumber,
            showSizeChanger: false,
          }}
          locale={{
            emptyText: (
              <Empty description="Chưa có khóa học nào bị từ chối, hoặc tất cả đã được nộp duyệt lại" />
            ),
          }}
          columns={[
            {
              title: "Khóa học",
              key: "course",
              render: (_: unknown, record: CourseResponse) => <CourseCell course={record} />,
            },
            { title: "Giảng viên", dataIndex: "instructorName", width: 160 },
            {
              title: "Lý do từ chối",
              dataIndex: "rejectionReason",
              render: (reason: string | null) => (
                <Tooltip title={reason}>
                  <Space size={6}>
                    <CloseCircleOutlined style={{ color: "#DC2626" }} />
                    <Typography.Text
                      style={{
                        display: "-webkit-box",
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: "vertical",
                        overflow: "hidden",
                        maxWidth: 360,
                      }}
                    >
                      {reason}
                    </Typography.Text>
                  </Space>
                </Tooltip>
              ),
            },
          ]}
        />
      </Card>
    </>
  );
}

export default function CourseModerationPage() {
  return (
    <div>
      <PageHeader icon={<FileSearchOutlined />} title="Duyệt khóa học" />

      <Tabs
        defaultActiveKey="pending"
        items={[
          { key: "pending", label: "Đang chờ duyệt", children: <PendingReviewTab /> },
          { key: "rejected", label: "Đã từ chối", children: <RejectedTab /> },
        ]}
      />
    </div>
  );
}
