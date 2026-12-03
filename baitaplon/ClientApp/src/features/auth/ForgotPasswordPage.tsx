import { ArrowLeftOutlined, MailOutlined } from "@ant-design/icons";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { Alert, Button, Form, Input, Result, Typography } from "antd";
import { Controller, useForm } from "react-hook-form";
import { Link } from "react-router-dom";
import { z } from "zod";
import AuthLayout from "../../components/AuthLayout";
import { forgotPassword } from "./authApi";

const forgotPasswordSchema = z.object({
  email: z.string().min(1, "Vui lòng nhập email").email("Email không hợp lệ"),
});

type ForgotPasswordForm = z.infer<typeof forgotPasswordSchema>;

export default function ForgotPasswordPage() {
  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<ForgotPasswordForm>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
  });

  const mutation = useMutation({
    mutationFn: (values: ForgotPasswordForm) => forgotPassword(values.email),
  });

  const onSubmit = (values: ForgotPasswordForm) => mutation.mutate(values);

  return (
    <AuthLayout
      title="Quên mật khẩu"
      subtitle="Nhập email đã đăng ký, chúng tôi sẽ gửi liên kết đặt lại mật khẩu"
      footer={
        <Typography.Paragraph style={{ marginBottom: 0 }}>
          <Link to="/login" style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <ArrowLeftOutlined /> Quay lại đăng nhập
          </Link>
        </Typography.Paragraph>
      }
    >
      {mutation.isSuccess ? (
        <Result
          status="success"
          title="Đã gửi email"
          subTitle="Nếu email này đã đăng ký tài khoản, chúng tôi đã gửi liên kết đặt lại mật khẩu — vui lòng kiểm tra hộp thư (cả mục Spam) và bấm vào liên kết trong 30 phút."
        />
      ) : (
        <>
          {mutation.isError && (
            <Alert
              type="error"
              message="Gửi yêu cầu thất bại. Vui lòng thử lại."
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
                  <Input
                    {...field}
                    autoFocus
                    size="large"
                    prefix={<MailOutlined style={{ color: "#98A2B3" }} />}
                  />
                )}
              />
            </Form.Item>

            <Button type="primary" htmlType="submit" block size="large" loading={mutation.isPending}>
              Gửi liên kết đặt lại mật khẩu
            </Button>
          </Form>
        </>
      )}
    </AuthLayout>
  );
}
