import {
  AppstoreOutlined,
  BookOutlined,
  CheckSquareOutlined,
  DashboardOutlined,
  LogoutOutlined,
  FileSearchOutlined,
  ReadOutlined,
  SolutionOutlined,
  TeamOutlined,
  UserOutlined,
  WalletOutlined,
} from "@ant-design/icons";
import { Avatar, Breadcrumb, Dropdown, Flex, Layout, Menu, Space, Tag, Typography } from "antd";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuthStore } from "../store/authStore";
import { BRAND } from "../theme";

const { Header, Sider, Content } = Layout;

// Backoffice dashboard shell — only ever reached by ADMIN/INSTRUCTOR accounts
// (AppShell routes everyone else to StorefrontLayout instead), so this no
// longer needs to handle guest or STUDENT-only cases like the cart icon.
export default function MainLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);

  const isInstructor = user?.roles.includes("INSTRUCTOR") ?? false;
  const isAdmin = user?.roles.includes("ADMIN") ?? false;

  // Menu chia theo nhóm (Chung / Giảng dạy / Quản trị) kiểu admin panel chuyên
  // nghiệp, thay vì 1 danh sách phẳng lẫn lộn mục của cả 2 vai trò.
  const menuItems = [
    { key: "/dashboard", icon: <DashboardOutlined />, label: "Tổng quan" },
    { key: "/courses", icon: <BookOutlined />, label: "Khóa học" },
    ...(isInstructor
      ? [
          {
            type: "group" as const,
            label: "Giảng dạy",
            children: [
              { key: "/my-courses", icon: <SolutionOutlined />, label: "Khóa học của tôi" },
              { key: "/wallet", icon: <WalletOutlined />, label: "Ví của tôi" },
            ],
          },
        ]
      : []),
    ...(isAdmin
      ? [
          {
            type: "group" as const,
            label: "Quản trị",
            children: [
              { key: "/admin/categories", icon: <AppstoreOutlined />, label: "Danh mục" },
              { key: "/admin/courses", icon: <CheckSquareOutlined />, label: "Duyệt khóa học" },
              { key: "/admin/all-courses", icon: <BookOutlined />, label: "Quản lý khóa học" },
              { key: "/admin/users", icon: <TeamOutlined />, label: "Quản lý người dùng" },
              { key: "/admin/orders", icon: <FileSearchOutlined />, label: "Đơn hàng & giao dịch" },
              { key: "/admin/withdrawals", icon: <WalletOutlined />, label: "Duyệt rút tiền" },
            ],
          },
        ]
      : []),
  ];

  // Nhãn breadcrumb tra theo đúng key/label đã khai báo ở trên, không lặp lại
  // danh sách lần thứ 2 - gộp phẳng cả mục lẻ lẫn mục trong group.
  const flatMenuLabels: Record<string, string> = {};
  for (const item of menuItems) {
    if ("children" in item && item.children) {
      for (const child of item.children) flatMenuLabels[child.key] = child.label as string;
    } else if ("key" in item) {
      flatMenuLabels[item.key] = item.label as string;
    }
  }
  const currentLabel = flatMenuLabels[location.pathname];

  const userMenuItems = [
    { key: "profile", icon: <UserOutlined />, label: "Hồ sơ cá nhân" },
    { type: "divider" as const },
    { key: "logout", icon: <LogoutOutlined />, label: "Đăng xuất", danger: true },
  ];

  return (
    <Layout style={{ minHeight: "100vh" }}>
      <Sider breakpoint="lg" collapsedWidth="0" width={232}>
        <Link
          to="/"
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            color: "#fff",
            padding: "18px 20px",
            fontWeight: 700,
            fontSize: 18,
            letterSpacing: 0.2,
          }}
        >
          <Flex
            align="center"
            justify="center"
            style={{
              width: 32,
              height: 32,
              borderRadius: 9,
              background: BRAND.primary,
              flexShrink: 0,
            }}
          >
            <ReadOutlined style={{ fontSize: 17, color: "#fff" }} />
          </Flex>
          EduHub
        </Link>
        <Menu
          theme="dark"
          mode="inline"
          selectedKeys={[location.pathname]}
          items={menuItems}
          onClick={({ key }) => navigate(key)}
          style={{ borderInlineEnd: "none" }}
        />
      </Sider>
      <Layout>
        <Header
          style={{
            background: "#fff",
            padding: "0 24px",
            boxShadow: "0 1px 2px rgba(16,24,40,0.06)",
            zIndex: 1,
          }}
        >
          <Flex justify="space-between" align="center" style={{ height: "100%" }} gap={16}>
            <Breadcrumb
              items={[
                { title: isAdmin ? "Quản trị" : "Bảng điều khiển" },
                ...(currentLabel ? [{ title: currentLabel }] : []),
              ]}
            />
            <Dropdown
              menu={{
                items: userMenuItems,
                onClick: ({ key }) => {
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
                <Typography.Text strong>{user?.fullName ?? user?.username}</Typography.Text>
                <Tag
                  color={isAdmin ? "purple" : "blue"}
                  style={{ fontSize: 11, lineHeight: "16px", padding: "0 6px", margin: 0 }}
                >
                  {isAdmin ? "Quản trị viên" : "Giảng viên"}
                </Tag>
              </Space>
            </Dropdown>
          </Flex>
        </Header>
        <Content style={{ margin: 24 }}>
          <Outlet />
        </Content>
      </Layout>
    </Layout>
  );
}
