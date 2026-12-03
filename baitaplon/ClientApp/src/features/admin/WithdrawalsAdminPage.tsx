import { CheckOutlined, CloseOutlined, WalletOutlined } from "@ant-design/icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Alert,
  Button,
  Card,
  Empty,
  Input,
  Modal,
  Popconfirm,
  Select,
  Space,
  Table,
  Tag,
  Typography,
  message,
} from "antd";
import { useState } from "react";
import PageHeader from "../../components/PageHeader";
import { getErrorMessage } from "../../utils/error";
import { formatCurrencyVnd } from "../../utils/format";
import { getAdminWithdrawals, processWithdrawal } from "../wallet/walletApi";
import {
  WITHDRAWAL_STATUS_COLORS,
  WITHDRAWAL_STATUS_LABELS,
  type WithdrawalResponse,
  type WithdrawalStatus,
} from "../wallet/types";

const PAGE_SIZE = 10;

const statusOptions: { label: string; value: WithdrawalStatus }[] = (
  Object.keys(WITHDRAWAL_STATUS_LABELS) as WithdrawalStatus[]
).map((status) => ({ label: WITHDRAWAL_STATUS_LABELS[status], value: status }));

export default function WithdrawalsAdminPage() {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<WithdrawalStatus | undefined>("PENDING");
  const [pageNumber, setPageNumber] = useState(1);
  const [rejecting, setRejecting] = useState<WithdrawalResponse | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [actionError, setActionError] = useState<string | null>(null);

  const { data, isLoading, isError } = useQuery({
    queryKey: ["admin-withdrawals", status, pageNumber],
    queryFn: () => getAdminWithdrawals({ status, pageNumber, pageSize: PAGE_SIZE }),
  });

  const processMutation = useMutation({
    mutationFn: ({
      id,
      action,
      reason,
    }: {
      id: number;
      action: "APPROVE" | "REJECT";
      reason?: string;
    }) => processWithdrawal(id, { action, reason }),
    onSuccess: (_data, variables) => {
      message.success(
        variables.action === "APPROVE" ? "Đã duyệt yêu cầu rút tiền" : "Đã từ chối yêu cầu rút tiền"
      );
      queryClient.invalidateQueries({ queryKey: ["admin-withdrawals"] });
      setRejecting(null);
      setRejectReason("");
    },
    onError: (error) => {
      const msg = getErrorMessage(error, "Xử lý yêu cầu thất bại. Vui lòng thử lại.");
      if (rejecting) {
        setActionError(msg);
      } else {
        message.error(msg);
      }
    },
  });

  return (
    <div>
      <PageHeader
        icon={<WalletOutlined />}
        title="Duyệt rút tiền"
        subtitle={`${data?.totalElements ?? 0} yêu cầu`}
      />

      {isError && (
        <Alert
          type="error"
          message="Không thể tải danh sách yêu cầu rút tiền."
          style={{ marginBottom: 16 }}
        />
      )}

      <Card
        styles={{ body: { padding: "16px 0 0" } }}
        title={
          <Select
            allowClear
            placeholder="Tất cả trạng thái"
            style={{ width: 200 }}
            options={statusOptions}
            value={status}
            onChange={(value) => {
              setStatus(value);
              setPageNumber(1);
            }}
          />
        }
      >
      <Table
        rowKey="id"
        loading={isLoading}
        dataSource={data?.content ?? []}
        scroll={{ x: 960 }}
        locale={{ emptyText: <Empty description="Không có yêu cầu rút tiền nào" /> }}
        pagination={{
          current: pageNumber,
          pageSize: PAGE_SIZE,
          total: data?.totalElements ?? 0,
          onChange: setPageNumber,
          showSizeChanger: false,
        }}
        columns={[
          { title: "Giảng viên", dataIndex: "instructorName" },
          {
            title: "Số tiền",
            dataIndex: "amount",
            render: (value: number) => formatCurrencyVnd(value),
          },
          {
            title: "Ngân hàng",
            key: "bank",
            render: (_: unknown, record: WithdrawalResponse) => (
              <div>
                <div>{record.bankName}</div>
                <Typography.Text type="secondary">
                  {record.bankAccountNumber} — {record.bankAccountHolder}
                </Typography.Text>
              </div>
            ),
          },
          {
            title: "Ngày yêu cầu",
            dataIndex: "createDate",
            render: (value: string) => new Date(value).toLocaleString("vi-VN"),
          },
          {
            title: "Trạng thái",
            dataIndex: "status",
            render: (statusValue: WithdrawalStatus) => (
              <Tag color={WITHDRAWAL_STATUS_COLORS[statusValue] ?? "default"}>
                {WITHDRAWAL_STATUS_LABELS[statusValue] ?? statusValue}
              </Tag>
            ),
          },
          {
            title: "Thao tác",
            key: "actions",
            width: 200,
            render: (_: unknown, record: WithdrawalResponse) =>
              record.status === "PENDING" ? (
                <Space>
                  <Popconfirm
                    title="Duyệt yêu cầu rút tiền này?"
                    okText="Duyệt"
                    cancelText="Hủy"
                    onConfirm={() =>
                      processMutation.mutate({ id: record.id, action: "APPROVE" })
                    }
                  >
                    <Button size="small" type="primary" icon={<CheckOutlined />} loading={processMutation.isPending}>
                      Duyệt
                    </Button>
                  </Popconfirm>
                  <Button
                    size="small"
                    danger
                    icon={<CloseOutlined />}
                    onClick={() => {
                      setActionError(null);
                      setRejectReason("");
                      setRejecting(record);
                    }}
                  >
                    Từ chối
                  </Button>
                </Space>
              ) : (
                "—"
              ),
          },
        ]}
      />
      </Card>

      <Modal
        title="Từ chối yêu cầu rút tiền"
        open={!!rejecting}
        onCancel={() => setRejecting(null)}
        onOk={() => {
          if (!rejecting) return;
          if (!rejectReason.trim()) {
            setActionError("Vui lòng nhập lý do từ chối");
            return;
          }
          processMutation.mutate({ id: rejecting.id, action: "REJECT", reason: rejectReason.trim() });
        }}
        confirmLoading={processMutation.isPending}
        okText="Từ chối"
        okButtonProps={{ danger: true }}
        cancelText="Hủy"
        destroyOnHidden
      >
        {actionError && <Alert type="error" message={actionError} style={{ marginBottom: 16 }} />}
        <Typography.Paragraph>
          Vui lòng nhập lý do từ chối yêu cầu rút tiền của{" "}
          <strong>{rejecting?.instructorName}</strong> ({formatCurrencyVnd(rejecting?.amount ?? 0)}).
        </Typography.Paragraph>
        <Input.TextArea
          rows={3}
          value={rejectReason}
          onChange={(e) => setRejectReason(e.target.value)}
          placeholder="Nhập lý do từ chối..."
        />
      </Modal>
    </div>
  );
}
