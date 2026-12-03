import { CheckCircleFilled, ReadOutlined } from "@ant-design/icons";
import { Flex, Grid, Space, Typography } from "antd";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { BRAND } from "../theme";

const HIGHLIGHTS = [
  "Video, tài liệu và bài kiểm tra học mọi lúc, theo dõi tiến độ rõ ràng",
  "Giảng viên thực chiến, nội dung được Admin kiểm duyệt trước khi lên khóa",
  "Thanh toán an toàn qua VNPay — vào học ngay sau khi hoàn tất",
];

// Khung dùng chung cho màn Đăng nhập/Đăng ký: bố cục chia đôi màn hình (bên
// trái giới thiệu thương hiệu, bên phải là form) - kiểu bố trí phổ biến ở các
// nền tảng SaaS/edtech chuyên nghiệp, thay cho 1 card đơn điệu giữa màn hình.
export default function AuthLayout({
  title,
  subtitle,
  children,
  footer,
  maxWidth = 400,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer: ReactNode;
  maxWidth?: number;
}) {
  const screens = Grid.useBreakpoint();
  const showBrandPanel = screens.md;

  return (
    <div style={{ minHeight: "100vh", display: "flex", background: "#fff" }}>
      {showBrandPanel && (
        <div
          style={{
            flex: "0 0 42%",
            maxWidth: 520,
            position: "relative",
            overflow: "hidden",
            background: `linear-gradient(150deg, ${BRAND.siderBg} 0%, ${BRAND.primaryDark} 55%, ${BRAND.primary} 100%)`,
            padding: "48px 44px",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
          }}
        >
          <div
            style={{
              position: "absolute",
              width: 420,
              height: 420,
              borderRadius: "50%",
              background: "rgba(255,255,255,0.06)",
              top: -160,
              right: -160,
            }}
          />
          <div
            style={{
              position: "absolute",
              width: 300,
              height: 300,
              borderRadius: "50%",
              background: "rgba(255,255,255,0.05)",
              bottom: -120,
              left: -100,
            }}
          />

          <Link
            to="/"
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              color: "#fff",
              fontWeight: 700,
              fontSize: 19,
              position: "relative",
              zIndex: 1,
            }}
          >
            <Flex
              align="center"
              justify="center"
              style={{ width: 36, height: 36, borderRadius: 10, background: "rgba(255,255,255,0.18)" }}
            >
              <ReadOutlined style={{ fontSize: 18, color: "#fff" }} />
            </Flex>
            EduHub
          </Link>

          <div style={{ position: "relative", zIndex: 1 }}>
            <Typography.Title level={2} style={{ color: "#fff", marginBottom: 16, fontSize: 32 }}>
              Học kỹ năng mới,
              <br />
              đúng lộ trình của bạn
            </Typography.Title>
            <Space direction="vertical" size={14}>
              {HIGHLIGHTS.map((text) => (
                <Space key={text} align="start" size={10}>
                  <CheckCircleFilled style={{ color: "#fff", opacity: 0.85, marginTop: 3, flexShrink: 0 }} />
                  <Typography.Text style={{ color: "rgba(255,255,255,0.85)", fontSize: 14.5 }}>
                    {text}
                  </Typography.Text>
                </Space>
              ))}
            </Space>
          </div>

          <Typography.Text style={{ color: "rgba(255,255,255,0.55)", fontSize: 12, position: "relative", zIndex: 1 }}>
            © 2026 EduHub — Hệ thống quản lý khóa học trực tuyến
          </Typography.Text>
        </div>
      )}

      <Flex
        vertical
        justify="center"
        align="center"
        style={{ flex: 1, padding: "32px 16px", background: BRAND.bodyBg }}
      >
        {!showBrandPanel && (
          <Link
            to="/"
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              color: BRAND.siderBg,
              fontWeight: 700,
              fontSize: 19,
              marginBottom: 24,
            }}
          >
            <Flex
              align="center"
              justify="center"
              style={{ width: 36, height: 36, borderRadius: 10, background: BRAND.primary }}
            >
              <ReadOutlined style={{ fontSize: 18, color: "#fff" }} />
            </Flex>
            EduHub
          </Link>
        )}

        <div style={{ width: "100%", maxWidth }}>
          <div style={{ marginBottom: 28 }}>
            <Typography.Title level={3} style={{ margin: 0 }}>
              {title}
            </Typography.Title>
            <Typography.Text type="secondary">{subtitle}</Typography.Text>
          </div>

          {children}

          <div style={{ marginTop: 24, textAlign: "center" }}>{footer}</div>
        </div>
      </Flex>
    </div>
  );
}
