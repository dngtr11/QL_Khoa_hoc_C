import {
  EditOutlined,
  FolderOutlined,
  InfoCircleOutlined,
  PlusOutlined,
  ReadOutlined,
  TeamOutlined,
} from "@ant-design/icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, Card, Empty, Input, Popconfirm, Select, Space, Table, Tag, Tooltip, Typography, message } from "antd";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { formatCurrencyVnd } from "../../utils/format";
import { deleteCourse, getAdminCourses, getCourseDeleteImpact, getMyCourses, updateCourseStatus } from "./coursesApi";
import { COURSE_LEVEL_LABELS, type CourseResponse } from "./types";
import { DELETE_ERROR_MESSAGES, getErrorMessage } from "../../utils/error";
import ConfirmDeleteButton from "../../components/ConfirmDeleteButton";
import PageHeader from "../../components/PageHeader";

const PAGE_SIZE = 10;

const STATUS_COLORS: Record<string, string> = {
  PUBLISHED: "green",
  DRAFT: "default",
  PENDING_REVIEW: "gold",
  REJECTED: "red",
  ARCHIVED: "default",
};

export default function MyCoursesPage({ adminMode = false }: { adminMode?: boolean }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [pageNumber, setPageNumber] = useState(1);
  const [keyword, setKeyword] = useState("");
  const [status, setStatus] = useState<string | undefined>();

  const { data, isLoading, isError } = useQuery({
    queryKey: [adminMode ? "admin-all-courses" : "my-courses", pageNumber, keyword, status],
    queryFn: () => adminMode
      ? getAdminCourses({ keyword: keyword || undefined, status, pageNumber, pageSize: PAGE_SIZE })
      : getMyCourses({ pageNumber, pageSize: PAGE_SIZE }),
  });

  const submitForReviewMutation = useMutation({
    mutationFn: (id: number) => updateCourseStatus(id, "PENDING_REVIEW"),
    onSuccess: () => {
      message.success("Đã nộp khóa học để duyệt");
      queryClient.invalidateQueries({ queryKey: [adminMode ? "admin-all-courses" : "my-courses"] });
    },
    onError: () => message.error("Nộp duyệt thất bại. Vui lòng thử lại."),
  });

  const deleteMutation = useMutation({
    mutationFn: ({ id, confirm }: { id: number; confirm: boolean }) => deleteCourse(id, confirm),
    onSuccess: () => {
      message.success("Đã xóa khóa học");
      queryClient.invalidateQueries({ queryKey: [adminMode ? "admin-all-courses" : "my-courses"] });
    },
    onError: (error) =>
      message.error(getErrorMessage(error, "Xóa khóa học thất bại", DELETE_ERROR_MESSAGES)),
  });

  return (
    <div>
      <PageHeader
        icon={<ReadOutlined />}
        title={adminMode ? "Quản lý khóa học" : "Khóa học của tôi"}
        subtitle={`${data?.totalElements ?? 0} khóa học`}
        action={!adminMode ? (
          <Button type="primary" icon={<PlusOutlined />} onClick={() => navigate("/courses/new")}>
            Tạo khóa học
          </Button>
        ) : undefined}
      />

      {adminMode && (
        <Card style={{ marginBottom: 16 }} styles={{ body: { padding: 16 } }}>
          <Space wrap>
            <Input.Search
              allowClear placeholder="Tìm theo tên khóa học..." value={keyword}
              onChange={(event) => { setKeyword(event.target.value); setPageNumber(1); }}
              style={{ width: 280 }}
            />
            <Select
              allowClear placeholder="Tất cả trạng thái" value={status}
              onChange={(value) => { setStatus(value); setPageNumber(1); }}
              style={{ width: 190 }}
              options={Object.keys(STATUS_COLORS).map((value) => ({ value, label: value }))}
            />
          </Space>
        </Card>
      )}

      {isError && (
        <Alert
          type="error"
          message="Không thể tải danh sách khóa học của bạn."
          style={{ marginBottom: 16 }}
        />
      )}

      <Card styles={{ body: { padding: 0 } }}>
      <Table
        rowKey="id"
        loading={isLoading}
        dataSource={data?.content ?? []}
        scroll={{ x: 900 }}
        locale={{
          emptyText: (
            <Empty description={adminMode ? "Không có khóa học phù hợp" : "Bạn chưa có khóa học nào"}>
              {!adminMode && (
              <Button type="primary" onClick={() => navigate("/courses/new")}>
                Tạo khóa học đầu tiên
              </Button>
              )}
            </Empty>
          ),
        }}
        pagination={{
          current: pageNumber,
          pageSize: PAGE_SIZE,
          total: data?.totalElements ?? 0,
          onChange: setPageNumber,
          showSizeChanger: false,
        }}
        columns={[
          {
            title: "Khóa học",
            key: "course",
            render: (_: unknown, record: CourseResponse) => (
              <Space>
                <div
                  style={{
                    width: 48,
                    height: 36,
                    borderRadius: 6,
                    overflow: "hidden",
                    flexShrink: 0,
                    background: record.thumbnailUrl ? undefined : "#EEF0F6",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  {record.thumbnailUrl ? (
                    <img
                      src={record.thumbnailUrl}
                      alt={record.title}
                      style={{ width: "100%", height: "100%", objectFit: "cover" }}
                    />
                  ) : (
                    <ReadOutlined style={{ color: "#98A2B3" }} />
                  )}
                </div>
                <Typography.Text strong ellipsis style={{ maxWidth: 240 }}>
                  {record.title}
                </Typography.Text>
              </Space>
            ),
          },
          { title: "Danh mục", dataIndex: "categoryName" },
          ...(adminMode ? [{ title: "Giảng viên", dataIndex: "instructorName" }] : []),
          {
            title: "Trình độ",
            dataIndex: "level",
            render: (level: CourseResponse["level"]) => COURSE_LEVEL_LABELS[level],
          },
          {
            title: "Giá",
            dataIndex: "price",
            render: (price: number) => formatCurrencyVnd(price),
          },
          {
            title: "Trạng thái",
            key: "status",
            render: (_: unknown, record: CourseResponse) =>
              record.status === "DRAFT" && record.rejectionReason ? (
                <Tooltip title={`Lý do từ chối: ${record.rejectionReason}`}>
                  <Tag color="red" icon={<InfoCircleOutlined />}>
                    Bị từ chối
                  </Tag>
                </Tooltip>
              ) : (
                <Tag color={STATUS_COLORS[record.status] ?? "default"}>{record.status}</Tag>
              ),
          },
          {
            title: "Thao tác",
            key: "actions",
            width: 260,
            render: (_: unknown, record: CourseResponse) => (
              <Space wrap>
                <Tooltip title="Sửa thông tin">
                  <Button size="small" icon={<EditOutlined />} onClick={() => navigate(`/courses/${record.id}/edit`)} />
                </Tooltip>
                <Tooltip title="Quản lý nội dung">
                  <Button size="small" icon={<FolderOutlined />} onClick={() => navigate(`/courses/${record.id}/content`)} />
                </Tooltip>
                <Tooltip title="Xem học viên">
                  <Button size="small" icon={<TeamOutlined />} onClick={() => navigate(`/courses/${record.id}/students`)} />
                </Tooltip>
                {!adminMode && record.status === "DRAFT" && (
                  <Popconfirm
                    title="Nộp khóa học này để duyệt?"
                    okText="Nộp duyệt"
                    cancelText="Hủy"
                    onConfirm={() => submitForReviewMutation.mutate(record.id)}
                  >
                    <Button size="small" type="primary" loading={submitForReviewMutation.isPending}>
                      Nộp duyệt
                    </Button>
                  </Popconfirm>
                )}
                <ConfirmDeleteButton
                  entityLabel="khóa học"
                  name={record.title}
                  fetchImpact={() => getCourseDeleteImpact(record.id)}
                  onDelete={(confirm) => deleteMutation.mutateAsync({ id: record.id, confirm })}
                  note="Đơn hàng, giao dịch thanh toán và thu nhập đã phát sinh từ khóa học vẫn được giữ lại."
                  buttonProps={{ size: "small" }}
                />
              </Space>
            ),
          },
        ]}
      />
      </Card>
    </div>
  );
}
