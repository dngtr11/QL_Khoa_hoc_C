import { zodResolver } from "@hookform/resolvers/zod";
import { ClockCircleOutlined, DollarOutlined, WalletOutlined } from "@ant-design/icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Alert,
  Button,
  Card,
  Col,
  Empty,
  Form,
  Input,
  InputNumber,
  Modal,
  Row,
  Skeleton,
  Statistic,
  Table,
  Tag,
  Typography,
  message,
} from "antd";
import { useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import { BRAND } from "../../theme";
import PageHeader from "../../components/PageHeader";
import { getErrorMessage } from "../../utils/error";
import { formatCurrencyVnd } from "../../utils/format";
import { createWithdrawal, getMyWithdrawals, getWallet } from "./walletApi";
import {
  MIN_WITHDRAWAL_AMOUNT,
  WITHDRAWAL_STATUS_COLORS,
  WITHDRAWAL_STATUS_LABELS,
  type WithdrawalResponse,
} from "./types";

const PAGE_SIZE = 10;

// Backend ErrorCode -> thông báo tiếng Việt cho các lỗi thường gặp khi rút tiền.
const WITHDRAW_ERROR_MESSAGES: Record<string, string> = {};

const withdrawSchema = z.object({
  amount: z
    .number({ error: "Vui lòng nhập số tiền" })
    .min(
      MIN_WITHDRAWAL_AMOUNT,
      `Số tiền rút tối thiểu là ${formatCurrencyVnd(MIN_WITHDRAWAL_AMOUNT)}`
    ),
  bankName: z.string().min(1, "Vui lòng nhập tên ngân hàng"),
  bankAccountNumber: z.string().min(1, "Vui lòng nhập số tài khoản"),
  bankAccountHolder: z.string().min(1, "Vui lòng nhập tên chủ tài khoản"),
});

type WithdrawForm = z.infer<typeof withdrawSchema>;

const emptyWithdrawValues: WithdrawForm = {
  amount: MIN_WITHDRAWAL_AMOUNT,
  bankName: "",
  bankAccountNumber: "",
  bankAccountHolder: "",
};

export default function WalletPage() {
  const queryClient = useQueryClient();
  const [pageNumber, setPageNumber] = useState(1);
  const [withdrawModalOpen, setWithdrawModalOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const {
    data: wallet,
    isLoading: isWalletLoading,
    isError: isWalletError,
  } = useQuery({
    queryKey: ["wallet"],
    queryFn: getWallet,
  });

  const {
    data: withdrawals,
    isLoading: isWithdrawalsLoading,
    isError: isWithdrawalsError,
  } = useQuery({
    queryKey: ["my-withdrawals", pageNumber],
    queryFn: () => getMyWithdrawals({ pageNumber, pageSize: PAGE_SIZE }),
  });

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<WithdrawForm>({
    resolver: zodResolver(withdrawSchema),
    defaultValues: emptyWithdrawValues,
  });

  useEffect(() => {
    if (withdrawModalOpen) {
      reset(emptyWithdrawValues);
      setFormError(null);
    }
  }, [withdrawModalOpen, reset]);

  const withdrawMutation = useMutation({
    mutationFn: (values: WithdrawForm) => createWithdrawal(values),
    onSuccess: () => {
      message.success("Yêu cầu rút tiền đã được gửi. Vui lòng chờ quản trị viên duyệt.");
      queryClient.invalidateQueries({ queryKey: ["wallet"] });
      queryClient.invalidateQueries({ queryKey: ["my-withdrawals"] });
      setWithdrawModalOpen(false);
    },
    onError: (error) => {
      setFormError(
        getErrorMessage(error, "Yêu cầu rút tiền thất bại. Vui lòng thử lại.", WITHDRAW_ERROR_MESSAGES)
      );
    },
  });

  const canWithdraw = (wallet?.balance ?? 0) >= MIN_WITHDRAWAL_AMOUNT;

  return (
    <div>
      <PageHeader
        icon={<WalletOutlined />}
        title="Ví của tôi"
        subtitle="Doanh thu thực nhận và lịch sử rút tiền"
        action={
          <Button
            type="primary"
            icon={<DollarOutlined />}
            disabled={!canWithdraw}
            onClick={() => setWithdrawModalOpen(true)}
          >
            Rút tiền
          </Button>
        }
      />

      {isWalletError && (
        <Alert type="error" message="Không thể tải thông tin ví." style={{ marginBottom: 16 }} />
      )}

      {isWalletLoading ? (
        <Skeleton active paragraph={{ rows: 2 }} />
      ) : (
        <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
          <Col xs={24} sm={12}>
            <Card>
              <Statistic
                title="Số dư khả dụng"
                prefix={<DollarOutlined style={{ fontSize: 18 }} />}
                value={formatCurrencyVnd(wallet?.balance ?? 0)}
                valueStyle={{ color: BRAND.primary }}
              />
            </Card>
          </Col>
          <Col xs={24} sm={12}>
            <Card>
              <Statistic
                title="Đang chờ duyệt"
                prefix={<ClockCircleOutlined style={{ fontSize: 18 }} />}
                value={formatCurrencyVnd(wallet?.frozenBalance ?? 0)}
                valueStyle={{ color: "#D97706" }}
              />
            </Card>
          </Col>
        </Row>
      )}

      {!canWithdraw && !isWalletLoading && (
        <Alert
          type="info"
          showIcon
          message={`Số dư khả dụng cần đạt tối thiểu ${formatCurrencyVnd(
            MIN_WITHDRAWAL_AMOUNT
          )} để có thể tạo yêu cầu rút tiền.`}
          style={{ marginBottom: 16 }}
        />
      )}

      {isWithdrawalsError && (
        <Alert
          type="error"
          message="Không thể tải lịch sử rút tiền."
          style={{ marginBottom: 16 }}
        />
      )}

      <Card title="Lịch sử rút tiền" styles={{ body: { padding: 0 } }}>
        <Table
          rowKey="id"
          loading={isWithdrawalsLoading}
          dataSource={withdrawals?.content ?? []}
          scroll={{ x: 760 }}
          locale={{ emptyText: <Empty description="Bạn chưa có yêu cầu rút tiền nào" /> }}
          pagination={{
            current: pageNumber,
            pageSize: PAGE_SIZE,
            total: withdrawals?.totalElements ?? 0,
            onChange: setPageNumber,
            showSizeChanger: false,
          }}
          columns={[
            {
              title: "Ngày yêu cầu",
              dataIndex: "createDate",
              render: (value: string) => new Date(value).toLocaleString("vi-VN"),
            },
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
              title: "Trạng thái",
              dataIndex: "status",
              render: (status: WithdrawalResponse["status"]) => (
                <Tag color={WITHDRAWAL_STATUS_COLORS[status] ?? "default"}>
                  {WITHDRAWAL_STATUS_LABELS[status] ?? status}
                </Tag>
              ),
            },
            {
              title: "Lý do từ chối",
              dataIndex: "reason",
              render: (reason: string | null, record: WithdrawalResponse) =>
                record.status === "REJECTED" && reason ? reason : "—",
            },
          ]}
        />
      </Card>

      <Modal
        title="Rút tiền"
        open={withdrawModalOpen}
        onCancel={() => setWithdrawModalOpen(false)}
        onOk={handleSubmit((values) => withdrawMutation.mutate(values))}
        confirmLoading={withdrawMutation.isPending}
        okText="Gửi yêu cầu"
        cancelText="Hủy"
        destroyOnHidden
      >
        {formError && (
          <Alert type="error" message={formError} style={{ marginBottom: 16 }} />
        )}
        <Form layout="vertical">
          <Form.Item
            label="Số tiền"
            validateStatus={errors.amount ? "error" : ""}
            help={
              errors.amount?.message ??
              `Tối thiểu ${formatCurrencyVnd(MIN_WITHDRAWAL_AMOUNT)}. Số dư khả dụng: ${formatCurrencyVnd(
                wallet?.balance ?? 0
              )}`
            }
          >
            <Controller
              name="amount"
              control={control}
              render={({ field }) => (
                <InputNumber
                  {...field}
                  style={{ width: "100%" }}
                  min={0}
                  step={100000}
                  formatter={(value) => (value ? `${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ",") : "")}
                  parser={(value) => Number(value?.replace(/,/g, "") ?? 0) as WithdrawForm["amount"]}
                />
              )}
            />
          </Form.Item>

          <Form.Item
            label="Tên ngân hàng"
            validateStatus={errors.bankName ? "error" : ""}
            help={errors.bankName?.message}
          >
            <Controller
              name="bankName"
              control={control}
              render={({ field }) => <Input {...field} placeholder="VD: Vietcombank" />}
            />
          </Form.Item>

          <Form.Item
            label="Số tài khoản"
            validateStatus={errors.bankAccountNumber ? "error" : ""}
            help={errors.bankAccountNumber?.message}
          >
            <Controller
              name="bankAccountNumber"
              control={control}
              render={({ field }) => <Input {...field} />}
            />
          </Form.Item>

          <Form.Item
            label="Tên chủ tài khoản"
            validateStatus={errors.bankAccountHolder ? "error" : ""}
            help={errors.bankAccountHolder?.message}
          >
            <Controller
              name="bankAccountHolder"
              control={control}
              render={({ field }) => <Input {...field} />}
            />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
