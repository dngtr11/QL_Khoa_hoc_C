import { LockOutlined, MailOutlined } from "@ant-design/icons";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { Alert, Button, Form, Input, Typography } from "antd";
import { Controller, useForm } from "react-hook-form";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { z } from "zod";
import AuthLayout from "../../components/AuthLayout";
import { useAuthStore } from "../../store/authStore";
import { login } from "./authApi";

const loginSchema = z.object({
  email: z.string().min(1, "Vui lòng nhập email").email("Email không hợp lệ"),
  password: z.string().min(1, "Vui lòng nhập mật khẩu"),
});

type LoginForm = z.infer<typeof loginSchema>;

export default function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = (location.state as { from?: string } | null)?.from ?? "/";
  const setAuth = useAuthStore((s) => s.login);

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  const mutation = useMutation({
    mutationFn: login,
    onSuccess: (res) => {
      setAuth(res.token, {
        id: res.id,
        username: res.username,
        fullName: res.fullName,
        roles: res.roles.map((r) => r.authority),
      });
      navigate(redirectTo, { replace: true });
    },
  });

  const onSubmit = (values: LoginForm) => mutation.mutate(values);

  return (
    <AuthLayout
      title="Đăng nhập"
      subtitle="Chào mừng bạn quay lại EduHub"
      footer={
        <>
          <Typography.Paragraph style={{ marginBottom: 8 }}>
            Chưa có tài khoản?{" "}
            <Link to="/register" state={location.state}>
              Đăng ký ngay
            </Link>
          </Typography.Paragraph>
          <Typography.Paragraph style={{ marginBottom: 0 }}>
            <Link to="/courses">Tiếp tục xem khóa học không cần đăng nhập</Link>
          </Typography.Paragraph>
        </>
      }
    >
      {mutation.isError && (
        <Alert
          type="error"
          message="Đăng nhập thất bại. Kiểm tra lại tài khoản/mật khẩu."
          style={{ marginBottom: 16 }}
        />
      )}

      <Form layout="vertical" onFinish={handleSubmit(onSubmit)}>
        <Form.Item
          label="Email"
          validateStatus={errors.email ? "error" : ""}
          help={errors.email?.message}
        >
          <Controller
            name="email"
            control={control}
            render={({ field }) => (
              <Input {...field} autoFocus size="large" prefix={<MailOutlined style={{ color: "#98A2B3" }} />} />
            )}
          />
        </Form.Item>

        <Form.Item
          label="Mật khẩu"
          validateStatus={errors.password ? "error" : ""}
          help={errors.password?.message}
        >
          <Controller
            name="password"
            control={control}
            render={({ field }) => (
              <Input.Password {...field} size="large" prefix={<LockOutlined style={{ color: "#98A2B3" }} />} />
            )}
          />
        </Form.Item>

        <div style={{ textAlign: "right", marginTop: -12, marginBottom: 20 }}>
          <Link to="/forgot-password">Quên mật khẩu?</Link>
        </div>

        <Button type="primary" htmlType="submit" block size="large" loading={mutation.isPending}>
          Đăng nhập
        </Button>
      </Form>
    </AuthLayout>
  );
}
