import { LockOutlined, MailOutlined, UserOutlined } from "@ant-design/icons";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { Alert, Button, Col, Form, Input, Row, Typography } from "antd";
import { Controller, useForm } from "react-hook-form";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { z } from "zod";
import AuthLayout from "../../components/AuthLayout";
import { useAuthStore } from "../../store/authStore";
import { getErrorMessage } from "../../utils/error";
import { register } from "./authApi";

const registerSchema = z
  .object({
    fullName: z.string().min(1, "Vui lòng nhập họ tên"),
    email: z.string().min(1, "Vui lòng nhập email").email("Email không hợp lệ"),
    password: z.string().min(6, "Mật khẩu cần ít nhất 6 ký tự"),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Mật khẩu nhập lại không khớp",
    path: ["confirmPassword"],
  });

type RegisterForm = z.infer<typeof registerSchema>;

export default function RegisterPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = (location.state as { from?: string } | null)?.from ?? "/";
  const setAuth = useAuthStore((s) => s.login);

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterForm>({
    resolver: zodResolver(registerSchema),
    defaultValues: { fullName: "", email: "", password: "", confirmPassword: "" },
  });

  const mutation = useMutation({
    mutationFn: (values: RegisterForm) =>
      register({
        password: values.password,
        fullName: values.fullName,
        email: values.email,
      }),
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

  const onSubmit = (values: RegisterForm) => mutation.mutate(values);

  return (
    <AuthLayout
      title="Tạo tài khoản học viên"
      subtitle="Đăng ký miễn phí để mua và học các khóa học trên EduHub"
      maxWidth={460}
      footer={
        <>
          <Typography.Paragraph style={{ marginBottom: 0 }}>
            Đã có tài khoản?{" "}
            <Link to="/login" state={location.state}>
              Đăng nhập
            </Link>
          </Typography.Paragraph>
          <Typography.Paragraph style={{ marginTop: 8, marginBottom: 0 }}>
            Muốn chia sẻ kiến thức? <Link to="/become-instructor">Đăng ký làm giảng viên</Link>
          </Typography.Paragraph>
        </>
      }
    >
      {mutation.isError && (
        <Alert
          type="error"
          message={getErrorMessage(mutation.error, "Đăng ký thất bại. Vui lòng thử lại.", {
            "06": "Email này đã được dùng cho tài khoản khác.",
            "47": "Email này đã được dùng cho tài khoản khác.",
          })}
          style={{ marginBottom: 16 }}
        />
      )}

      <Form layout="vertical" onFinish={handleSubmit(onSubmit)} size="middle">
        <Form.Item
          label="Họ và tên"
          validateStatus={errors.fullName ? "error" : ""}
          help={errors.fullName?.message}
        >
          <Controller
            name="fullName"
            control={control}
            render={({ field }) => (
              <Input {...field} autoFocus prefix={<UserOutlined style={{ color: "#98A2B3" }} />} />
            )}
          />
        </Form.Item>

        <Form.Item
          label="Email"
          validateStatus={errors.email ? "error" : ""}
          help={errors.email?.message}
        >
          <Controller
            name="email"
            control={control}
            render={({ field }) => (
              <Input {...field} prefix={<MailOutlined style={{ color: "#98A2B3" }} />} />
            )}
          />
        </Form.Item>

        <Row gutter={12}>
          <Col xs={24} sm={12}>
            <Form.Item
              label="Mật khẩu"
              validateStatus={errors.password ? "error" : ""}
              help={errors.password?.message}
            >
              <Controller
                name="password"
                control={control}
                render={({ field }) => (
                  <Input.Password {...field} prefix={<LockOutlined style={{ color: "#98A2B3" }} />} />
                )}
              />
            </Form.Item>
          </Col>
          <Col xs={24} sm={12}>
            <Form.Item
              label="Nhập lại mật khẩu"
              validateStatus={errors.confirmPassword ? "error" : ""}
              help={errors.confirmPassword?.message}
            >
              <Controller
                name="confirmPassword"
                control={control}
                render={({ field }) => (
                  <Input.Password {...field} prefix={<LockOutlined style={{ color: "#98A2B3" }} />} />
                )}
              />
            </Form.Item>
          </Col>
        </Row>

        <Button type="primary" htmlType="submit" block size="large" loading={mutation.isPending}>
          Đăng ký
        </Button>
      </Form>
    </AuthLayout>
  );
}
