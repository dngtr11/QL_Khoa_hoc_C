import type { ReactNode } from "react";
import { Typography } from "antd";
import { BRAND } from "../theme";

// Header dùng chung cho các trang quản trị/CRUD: icon badge gradient + tiêu đề +
// phụ đề + khu vực hành động bên phải - đúng pattern đã áp dụng ở OrdersListPage/
// DashboardPage, tách ra đây để toàn bộ trang "sơ sài" trước đây dùng chung 1 kiểu.
export default function PageHeader({
  icon,
  title,
  subtitle,
  action,
}: {
  icon: ReactNode;
  title: string;
  subtitle?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 12,
        marginBottom: 20,
        flexWrap: "wrap",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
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
            color: "#fff",
            fontSize: 18,
          }}
        >
          {icon}
        </div>
        <div>
          <Typography.Title level={4} style={{ margin: 0 }}>
            {title}
          </Typography.Title>
          {subtitle && <Typography.Text type="secondary">{subtitle}</Typography.Text>}
        </div>
      </div>
      {action}
    </div>
  );
}
