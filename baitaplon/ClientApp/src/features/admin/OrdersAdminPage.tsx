import { DownloadOutlined, FileSearchOutlined, SearchOutlined } from "@ant-design/icons";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Button, Card, DatePicker, Descriptions, Flex, Input, Select, Space, Table, Tag, Typography, message } from "antd";
import type { Dayjs } from "dayjs";
import { useMemo, useState } from "react";
import PageHeader from "../../components/PageHeader";
import { useDebouncedValue } from "../../hooks/useDebouncedValue";
import { formatCurrencyVnd } from "../../utils/format";
import { exportAdminOrders, getAdminOrders } from "../orders/ordersApi";
import type { AdminOrderResponse, OrderStatus } from "../orders/types";

const { RangePicker } = DatePicker;
const PAGE_SIZE = 10;
const STATUS_LABELS: Record<OrderStatus, string> = {
  PENDING: "Chờ thanh toán", PAID: "Đã thanh toán", FAILED: "Thất bại",
  CANCELLED: "Đã hủy", REFUNDED: "Đã hoàn tiền",
};
const STATUS_COLORS: Record<OrderStatus, string> = {
  PENDING: "gold", PAID: "green", FAILED: "red", CANCELLED: "default", REFUNDED: "blue",
};

export default function OrdersAdminPage() {
  const [keyword, setKeyword] = useState("");
  const debouncedKeyword = useDebouncedValue(keyword);
  const [status, setStatus] = useState<OrderStatus | undefined>();
  const [range, setRange] = useState<[Dayjs | null, Dayjs | null] | null>(null);
  const [pageNumber, setPageNumber] = useState(1);
  const [exporting, setExporting] = useState(false);
  const filters = useMemo(() => ({
    keyword: debouncedKeyword || undefined,
    status,
    from: range?.[0]?.format("YYYY-MM-DD"),
    to: range?.[1]?.format("YYYY-MM-DD"),
  }), [debouncedKeyword, status, range]);

  const { data, isLoading, isFetching } = useQuery({
    queryKey: ["admin-orders", filters, pageNumber],
    queryFn: () => getAdminOrders({ ...filters, pageNumber, pageSize: PAGE_SIZE }),
    placeholderData: keepPreviousData,
  });

  const handleExport = async () => {
    setExporting(true);
    try {
      await exportAdminOrders(filters);
      message.success("Đã xuất báo cáo đơn hàng");
    } catch {
      message.error("Không thể xuất báo cáo");
    } finally {
      setExporting(false);
    }
  };

  return (
    <div>
      <PageHeader
        icon={<FileSearchOutlined />}
        title="Đơn hàng & giao dịch"
        subtitle={`${data?.totalElements ?? 0} đơn hàng`}
        action={<Button icon={<DownloadOutlined />} loading={exporting} onClick={handleExport}>Xuất Excel (CSV)</Button>}
      />
      <Card>
        <Flex gap={12} wrap style={{ marginBottom: 16 }}>
          <Input
            allowClear prefix={<SearchOutlined />} value={keyword}
            placeholder="Mã đơn, tên hoặc email học viên..."
            onChange={(event) => { setKeyword(event.target.value); setPageNumber(1); }}
            style={{ width: 300 }}
          />
          <Select
            allowClear placeholder="Tất cả trạng thái" value={status}
            options={(Object.keys(STATUS_LABELS) as OrderStatus[]).map((value) => ({ value, label: STATUS_LABELS[value] }))}
            onChange={(value) => { setStatus(value); setPageNumber(1); }} style={{ width: 180 }}
          />
          <RangePicker
            format="DD/MM/YYYY" value={range}
            onChange={(value) => { setRange(value as [Dayjs | null, Dayjs | null] | null); setPageNumber(1); }}
          />
        </Flex>
        <Table<AdminOrderResponse>
          rowKey="id" loading={isLoading || isFetching} dataSource={data?.content ?? []}
          pagination={{ current: pageNumber, pageSize: PAGE_SIZE, total: data?.totalElements ?? 0, showSizeChanger: false, onChange: setPageNumber }}
          expandable={{
            expandedRowRender: (record) => (
              <Descriptions size="small" column={{ xs: 1, md: 2 }} bordered>
                <Descriptions.Item label="Mã giao dịch">{record.transactionCode ?? "—"}</Descriptions.Item>
                <Descriptions.Item label="Cổng thanh toán">{record.transactionProvider ?? record.paymentMethod ?? "—"}</Descriptions.Item>
                <Descriptions.Item label="Thời gian thanh toán">{record.paidAt ? new Date(record.paidAt).toLocaleString("vi-VN") : "—"}</Descriptions.Item>
                <Descriptions.Item label="Khóa học">
                  <Space direction="vertical" size={2}>{record.items.map((item) => <Typography.Text key={item.id}>{item.courseTitle} · {formatCurrencyVnd(item.price)}</Typography.Text>)}</Space>
                </Descriptions.Item>
              </Descriptions>
            ),
          }}
          columns={[
            { title: "Mã đơn", dataIndex: "orderCode", width: 190, render: (value: string) => <Typography.Text copyable>{value}</Typography.Text> },
            { title: "Học viên", render: (_, row) => <div><Typography.Text strong>{row.studentName}</Typography.Text><br/><Typography.Text type="secondary">{row.studentEmail ?? "—"}</Typography.Text></div> },
            { title: "Thanh toán", dataIndex: "finalAmount", width: 150, render: formatCurrencyVnd },
            { title: "Trạng thái", dataIndex: "status", width: 140, render: (value: OrderStatus) => <Tag color={STATUS_COLORS[value]}>{STATUS_LABELS[value] ?? value}</Tag> },
            { title: "Ngày tạo", dataIndex: "createDate", width: 165, render: (value: string) => new Date(value).toLocaleString("vi-VN") },
          ]}
        />
      </Card>
    </div>
  );
}
