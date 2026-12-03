import {
  BarChartOutlined,
  LoginOutlined,
  LogoutOutlined,
  ReadOutlined,
  SearchOutlined,
  ShoppingCartOutlined,
  UnorderedListOutlined,
  UserAddOutlined,
  UserOutlined,
} from "@ant-design/icons";
import { Avatar, Badge, Button, Dropdown, Flex, Grid, Input, Layout, Space, Typography } from "antd";
import { useState } from "react";
import { Link, Outlet, useNavigate } from "react-router-dom";
import { useAuthStore } from "../store/authStore";
import { useCartStore } from "../store/cartStore";
import { BRAND } from "../theme";

const { Header, Content, Footer } = Layout;
const MAX_WIDTH = 1200;

// Public-facing "storefront" chrome — a normal top-nav website, not the
// backoffice dashboard shell. Used for guests and STUDENT accounts (see
// AppShell); Admin/Instructor never see this, they get MainLayout instead.
export default function StorefrontLayout() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const logout = useAuthStore((s) => s.logout);
  const cartCount = useCartStore((s) => s.items.length);
  const screens = Grid.useBreakpoint();
  const [navKeyword, setNavKeyword] = useState("");

  const userMenuItems = [
    { key: "dashboard", icon: <BarChartOutlined />, label: "Thống kê học tập" },
    { key: "learning", icon: <ReadOutlined />, label: "Học tập của tôi" },
    { key: "orders", icon: <UnorderedListOutlined />, label: "Đơn hàng của tôi" },
    { key: "profile", icon: <UserOutlined />, label: "Hồ sơ cá nhân" },
    { type: "divider" as const },
    { key: "logout", icon: <LogoutOutlined />, label: "Đăng xuất", danger: true },
  ];

  return (
    <Layout style={{ minHeight: "100vh", background: "#fff" }}>
      <Header
        style={{
          background: "#fff",
          borderBottom: "1px solid #EEF0F6",
          padding: 0,
          height: "auto",
          lineHeight: "normal",
        }}
      >
        <Flex
          align="center"
          justify="space-between"
          style={{ maxWidth: MAX_WIDTH, margin: "0 auto", padding: "14px 24px" }}
          gap={16}
        >
          <Link
            to="/"
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              color: BRAND.siderBg,
              fontWeight: 700,
              fontSize: 19,
              letterSpacing: 0.2,
              flexShrink: 0,
            }}
          >
            <Flex
              align="center"
              justify="center"
              style={{ width: 34, height: 34, borderRadius: 9, background: BRAND.primary, flexShrink: 0 }}
            >
              <ReadOutlined style={{ fontSize: 18, color: "#fff" }} />
            </Flex>
            EduHub
          </Link>

          {screens.md && (
            <Input.Search
              allowClear
              placeholder="Tìm khóa học..."
              prefix={<SearchOutlined style={{ color: "#9CA3AF" }} />}
              value={navKeyword}
              onChange={(e) => setNavKeyword(e.target.value)}
              onSearch={(value) => {
                const qs = value ? `?keyword=${encodeURIComponent(value)}` : "";
                navigate(`/courses${qs}`);
              }}
              style={{ flex: 1, maxWidth: 420 }}
            />
          )}

          <Flex align="center" gap={10} style={{ flexShrink: 0 }}>
            {isAuthenticated ? (
              <>
                <Badge count={cartCount} size="small">
                  <Button
                    shape="circle"
                    icon={<ShoppingCartOutlined />}
                    onClick={() => navigate("/cart")}
                  />
                </Badge>
                <Dropdown
                  menu={{
                    items: userMenuItems,
                    onClick: ({ key }) => {
                      if (key === "dashboard") navigate("/dashboard");
                      if (key === "learning") navigate("/learning");
                      if (key === "orders") navigate("/orders");
                      if (key === "profile") navigate("/profile");
                      if (key === "logout") {
                        logout();
                        navigate("/login");
                      }
                    },
                  }}
                  trigger={["click"]}
                >
                  <Space style={{ cursor: "pointer" }}>
                    <Avatar style={{ background: BRAND.primary }}>
                      {user?.fullName?.charAt(0) ?? "?"}
                    </Avatar>
                    <Typography.Text strong className="storefront-username">
                      {user?.fullName ?? user?.username}
                    </Typography.Text>
                  </Space>
                </Dropdown>
              </>
            ) : (
              <Space>
                <Button icon={<LoginOutlined />} onClick={() => navigate("/login")}>
                  Đăng nhập
                </Button>
                <Button type="primary" icon={<UserAddOutlined />} onClick={() => navigate("/register")}>
                  Đăng ký
                </Button>
              </Space>
            )}
          </Flex>
        </Flex>
      </Header>

      <Content style={{ background: BRAND.bodyBg }}>
        <div style={{ maxWidth: MAX_WIDTH, margin: "0 auto", padding: "24px" }}>
          <Outlet />
        </div>
      </Content>

      <Footer style={{ textAlign: "center", color: "#98A2B3", background: "#fff", borderTop: "1px solid #EEF0F6" }}>
        © 2026 EduHub — Hệ thống quản lý khóa học trực tuyến
      </Footer>
    </Layout>
  );
}
