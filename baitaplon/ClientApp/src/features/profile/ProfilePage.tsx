import { zodResolver } from "@hookform/resolvers/zod";
import { LockOutlined, MailOutlined, UserOutlined } from "@ant-design/icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Alert,
  Avatar,
  Button,
  Card,
  Col,
  Form,
  Input,
  Row,
  Skeleton,
  Space,
  Tag,
  Typography,
  message,
} from "antd";
import { useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import { BRAND } from "../../theme";
import { useAuthStore } from "../../store/authStore";
import { ACCOUNT_ERROR_MESSAGES, getErrorMessage } from "../../utils/error";
import { changePassword, getProfile, updateProfile } from "./profileApi";
import type { ProfileResponse } from "./types";

const ROLE_LABELS: Record<string, string> = {
  ADMIN: "Quản trị viên",
  INSTRUCTOR: "Giảng viên",
  STUDENT: "Học viên",
};

const profileSchema = z.object({
  fullName: z.string().min(1, "Vui lòng nhập họ và tên"),
  email: z.string().email("Email không hợp lệ").optional().or(z.literal("")),
});

type ProfileForm = z.infer<typeof profileSchema>;

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, "Vui lòng nhập mật khẩu hiện tại"),
    newPassword: z.string().min(6, "Mật khẩu mới phải có ít nhất 6 ký tự"),
    confirmPassword: z.string().min(1, "Vui lòng xác nhận mật khẩu mới"),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "Mật khẩu xác nhận không khớp",
    path: ["confirmPassword"],
  });

type PasswordForm = z.infer<typeof passwordSchema>;

const emptyPasswordValues: PasswordForm = {
  currentPassword: "",
  newPassword: "",
  confirmPassword: "",
};

export default function ProfilePage() {
  const updateAuthUser = useAuthStore((s) => s.updateUser);
  const queryClient = useQueryClient();
  const [profileError, setProfileError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  const {
    data: profile,
    isLoading,
    isError,
  } = useQuery({
    queryKey: ["profile"],
    queryFn: getProfile,
  });

  const {
    control: profileControl,
    handleSubmit: handleProfileSubmit,
    reset: resetProfile,
    formState: { errors: profileErrors },
  } = useForm<ProfileForm>({
    resolver: zodResolver(profileSchema),
    defaultValues: { fullName: "", email: "" },
  });

  useEffect(() => {
    if (profile) {
      resetProfile({ fullName: profile.fullName, email: profile.email ?? "" });
    }
  }, [profile, resetProfile]);

  const {
    control: passwordControl,
    handleSubmit: handlePasswordSubmit,
    reset: resetPassword,
    formState: { errors: passwordErrors },
  } = useForm<PasswordForm>({
    resolver: zodResolver(passwordSchema),
    defaultValues: emptyPasswordValues,
  });

  const updateProfileMutation = useMutation({
    mutationFn: (values: ProfileForm) =>
      updateProfile({ fullName: values.fullName, email: values.email || undefined }),
    onSuccess: (updated: ProfileResponse) => {
      message.success("Cập nhật hồ sơ thành công");
      setProfileError(null);
      queryClient.setQueryData(["profile"], updated);
      updateAuthUser({ fullName: updated.fullName, email: updated.email ?? undefined });
    },
    onError: (error) => {
      setProfileError(
        getErrorMessage(error, "Cập nhật hồ sơ thất bại. Vui lòng thử lại.", ACCOUNT_ERROR_MESSAGES)
      );
    },
  });

  const changePasswordMutation = useMutation({
    mutationFn: (values: PasswordForm) =>
      changePassword({
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
      }),
    onSuccess: () => {
      message.success("Đổi mật khẩu thành công");
      setPasswordError(null);
      resetPassword(emptyPasswordValues);
    },
    onError: (error) => {
      setPasswordError(getErrorMessage(error, "Đổi mật khẩu thất bại. Vui lòng thử lại."));
    },
  });

  if (isLoading) {
    return <Skeleton active avatar paragraph={{ rows: 4 }} />;
  }

  if (isError || !profile) {
    return <Alert type="error" message="Không thể tải thông tin hồ sơ." />;
  }

  return (
    <div>
      <Typography.Title level={4} style={{ marginBottom: 20 }}>
        Hồ sơ cá nhân
      </Typography.Title>

      <div
        style={{
          background: `linear-gradient(135deg, ${BRAND.primary} 0%, ${BRAND.primaryDark} 100%)`,
          borderRadius: 14,
          padding: "24px 28px",
          marginBottom: 20,
          display: "flex",
          alignItems: "center",
          gap: 20,
          flexWrap: "wrap",
        }}
      >
        <Avatar size={72} style={{ background: "rgba(255,255,255,0.2)", fontSize: 28, fontWeight: 600 }}>
          {profile.fullName.charAt(0).toUpperCase()}
        </Avatar>
        <div>
          <Typography.Title level={4} style={{ margin: 0, color: "#fff" }}>
            {profile.fullName}
          </Typography.Title>
          <Typography.Text style={{ color: "rgba(255,255,255,0.75)" }}>
            @{profile.username} {profile.email ? `· ${profile.email}` : ""}
          </Typography.Text>
          <div style={{ marginTop: 8 }}>
            <Space wrap>
              {profile.roles.map((role) => (
                <Tag key={role} color="rgba(255,255,255,0.2)" style={{ color: "#fff", border: "none" }}>
                  {ROLE_LABELS[role] ?? role}
                </Tag>
              ))}
            </Space>
          </div>
        </div>
      </div>

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={12}>
          <Card title="Thông tin cơ bản" style={{ height: "100%" }}>
            {profileError && (
              <Alert
                type="error"
                message={profileError}
                closable
                onClose={() => setProfileError(null)}
                style={{ marginBottom: 16 }}
              />
            )}

            <Form layout="vertical">
              <Form.Item
                label="Họ và tên"
                validateStatus={profileErrors.fullName ? "error" : ""}
                help={profileErrors.fullName?.message}
              >
                <Controller
                  name="fullName"
                  control={profileControl}
                  render={({ field }) => <Input {...field} prefix={<UserOutlined style={{ color: "#98A2B3" }} />} />}
                />
              </Form.Item>

              <Form.Item
                label="Email"
                validateStatus={profileErrors.email ? "error" : ""}
                help={profileErrors.email?.message}
              >
                <Controller
                  name="email"
                  control={profileControl}
                  render={({ field }) => <Input {...field} prefix={<MailOutlined style={{ color: "#98A2B3" }} />} />}
                />
              </Form.Item>

              <Button
                type="primary"
                loading={updateProfileMutation.isPending}
                onClick={handleProfileSubmit((values) => updateProfileMutation.mutate(values))}
              >
                Lưu thay đổi
              </Button>
            </Form>
          </Card>
        </Col>

        <Col xs={24} lg={12}>
          <Card title="Đổi mật khẩu" style={{ height: "100%" }}>
            {passwordError && (
              <Alert
                type="error"
                message={passwordError}
                closable
                onClose={() => setPasswordError(null)}
                style={{ marginBottom: 16 }}
              />
            )}

            <Form layout="vertical">
              <Form.Item
                label="Mật khẩu hiện tại"
                validateStatus={passwordErrors.currentPassword ? "error" : ""}
                help={passwordErrors.currentPassword?.message}
              >
                <Controller
                  name="currentPassword"
                  control={passwordControl}
                  render={({ field }) => <Input.Password {...field} prefix={<LockOutlined style={{ color: "#98A2B3" }} />} />}
                />
              </Form.Item>

              <Form.Item
                label="Mật khẩu mới"
                validateStatus={passwordErrors.newPassword ? "error" : ""}
                help={passwordErrors.newPassword?.message}
              >
                <Controller
                  name="newPassword"
                  control={passwordControl}
                  render={({ field }) => <Input.Password {...field} prefix={<LockOutlined style={{ color: "#98A2B3" }} />} />}
                />
              </Form.Item>

              <Form.Item
                label="Xác nhận mật khẩu mới"
                validateStatus={passwordErrors.confirmPassword ? "error" : ""}
                help={passwordErrors.confirmPassword?.message}
              >
                <Controller
                  name="confirmPassword"
                  control={passwordControl}
                  render={({ field }) => <Input.Password {...field} prefix={<LockOutlined style={{ color: "#98A2B3" }} />} />}
                />
              </Form.Item>

              <Button
                type="primary"
                loading={changePasswordMutation.isPending}
                onClick={handlePasswordSubmit((values) => changePasswordMutation.mutate(values))}
              >
                Đổi mật khẩu
              </Button>
            </Form>
          </Card>
        </Col>
      </Row>
    </div>
  );
}
