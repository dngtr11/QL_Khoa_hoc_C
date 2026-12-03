import { LockOutlined, MailOutlined, UserOutlined } from "@ant-design/icons";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { Alert, Button, Col, Form, Input, Row, Typography } from "antd";
import { Controller, useForm } from "react-hook-form";
import { Link, useNavigate } from "react-router-dom";
import { z } from "zod";
import AuthLayout from "../../components/AuthLayout";
import { useAuthStore } from "../../store/authStore";
import { getErrorMessage } from "../../utils/error";
import { registerInstructor } from "./authApi";

const schema = z.object({
  fullName: z.string().trim().min(1, "Vui lòng nhập họ tên"),
  email: z.string().trim().min(1, "Vui lòng nhập email").email("Email không hợp lệ"),
  password: z.string().min(6, "Mật khẩu cần ít nhất 6 ký tự"),
  confirmPassword: z.string(),
}).refine((data) => data.password === data.confirmPassword, {
  message: "Mật khẩu nhập lại không khớp",
  path: ["confirmPassword"],
});

type FormValues = z.infer<typeof schema>;

export default function InstructorApplicationPage() {
  const navigate = useNavigate();
  const setAuth = useAuthStore((state) => state.login);
  const { control, handleSubmit, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { fullName: "", email: "", password: "", confirmPassword: "" },
  });

  const mutation = useMutation({
    mutationFn: (values: FormValues) => registerInstructor({
      fullName: values.fullName,
      email: values.email,
      password: values.password,
    }),
    onSuccess: (response) => {
      setAuth(response.token, {
        id: response.id,
        username: response.username,
        fullName: response.fullName,
        roles: response.roles.map((role) => role.authority),
      });
      navigate("/dashboard", { replace: true });
    },
  });

  return (
    <AuthLayout
      title="Đăng ký tài khoản giảng viên"
      subtitle="Tạo tài khoản và bắt đầu xây dựng khóa học trên EduHub"
      maxWidth={460}
      footer={
        <>
          <Typography.Paragraph style={{ marginBottom: 8 }}>
            Chỉ muốn tham gia học? <Link to="/register">Đăng ký học viên</Link>
          </Typography.Paragraph>
          <Typography.Paragraph style={{ marginBottom: 0 }}>
            Đã có tài khoản? <Link to="/login">Đăng nhập</Link>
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
      <Form layout="vertical" onFinish={handleSubmit((values) => mutation.mutate(values))}>
        <Form.Item label="Họ và tên" validateStatus={errors.fullName ? "error" : ""} help={errors.fullName?.message}>
          <Controller name="fullName" control={control} render={({ field }) => (
            <Input {...field} autoFocus prefix={<UserOutlined style={{ color: "#98A2B3" }} />} />
          )} />
        </Form.Item>
        <Form.Item label="Email" validateStatus={errors.email ? "error" : ""} help={errors.email?.message}>
          <Controller name="email" control={control} render={({ field }) => (
            <Input {...field} prefix={<MailOutlined style={{ color: "#98A2B3" }} />} />
          )} />
        </Form.Item>
        <Row gutter={12}>
          <Col xs={24} sm={12}>
            <Form.Item label="Mật khẩu" validateStatus={errors.password ? "error" : ""} help={errors.password?.message}>
              <Controller name="password" control={control} render={({ field }) => (
                <Input.Password {...field} prefix={<LockOutlined style={{ color: "#98A2B3" }} />} />
              )} />
            </Form.Item>
          </Col>
          <Col xs={24} sm={12}>
            <Form.Item label="Nhập lại mật khẩu" validateStatus={errors.confirmPassword ? "error" : ""} help={errors.confirmPassword?.message}>
              <Controller name="confirmPassword" control={control} render={({ field }) => (
                <Input.Password {...field} prefix={<LockOutlined style={{ color: "#98A2B3" }} />} />
              )} />
            </Form.Item>
          </Col>
        </Row>
        <Button type="primary" htmlType="submit" block size="large" loading={mutation.isPending}>
          Đăng ký giảng viên
        </Button>
      </Form>
    </AuthLayout>
  );
}
