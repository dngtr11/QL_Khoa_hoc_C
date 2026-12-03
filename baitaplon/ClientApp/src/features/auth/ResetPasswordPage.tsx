import { LockOutlined } from "@ant-design/icons";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { Alert, Button, Form, Input, Result } from "antd";
import { Controller, useForm } from "react-hook-form";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { z } from "zod";
import AuthLayout from "../../components/AuthLayout";
import { getErrorMessage } from "../../utils/error";
import { resetPasswordByToken } from "./authApi";

const resetPasswordSchema = z
  .object({
    newPassword: z.string().min(6, "Mật khẩu cần ít nhất 6 ký tự"),
    confirmPassword: z.string(),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "Mật khẩu nhập lại không khớp",
    path: ["confirmPassword"],
  });

type ResetPasswordForm = z.infer<typeof resetPasswordSchema>;

// Backend ErrorCode "46" khi liên kết đã dùng, hết hạn (>30 phút), hoặc token không tồn tại.
const RESET_ERROR_MESSAGES: Record<string, string> = {
  "46": "Liên kết đặt lại mật khẩu không hợp lệ hoặc đã hết hạn. Vui lòng yêu cầu gửi lại.",
};

export default function ResetPasswordPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token");

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<ResetPasswordForm>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { newPassword: "", confirmPassword: "" },
  });

  const mutation = useMutation({
    mutationFn: (values: ResetPasswordForm) => resetPasswordByToken(token!, values.newPassword),
  });

  const onSubmit = (values: ResetPasswordForm) => mutation.mutate(values);

  if (!token) {
    return (
      <AuthLayout
        title="Đặt lại mật khẩu"
        subtitle=""
        footer={<Link to="/forgot-password">Yêu cầu gửi lại liên kết</Link>}
      >
        <Alert type="error" message="Liên kết không hợp lệ — thiếu mã xác nhận." showIcon />
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Đặt lại mật khẩu"
      subtitle="Nhập mật khẩu mới cho tài khoản của bạn"
      footer={<Link to="/login">Quay lại đăng nhập</Link>}
    >
      {mutation.isSuccess ? (
        <Result
          status="success"
          title="Đặt lại mật khẩu thành công"
          subTitle="Bạn có thể đăng nhập bằng mật khẩu mới ngay bây giờ."
          extra={
            <Button type="primary" onClick={() => navigate("/login")}>
              Đến trang đăng nhập
            </Button>
          }
        />
      ) : (
        <>
          {mutation.isError && (
            <Alert
              type="error"
              message={getErrorMessage(
                mutation.error,
                "Đặt lại mật khẩu thất bại. Vui lòng thử lại.",
                RESET_ERROR_MESSAGES
              )}
              style={{ marginBottom: 16 }}
            />
          )}
          <Form layout="vertical" onFinish={handleSubmit(onSubmit)}>
            <Form.Item
              label="Mật khẩu mới"
              validateStatus={errors.newPassword ? "error" : ""}
              help={errors.newPassword?.message}
            >
              <Controller
                name="newPassword"
                control={control}
                render={({ field }) => (
                  <Input.Password
                    {...field}
                    autoFocus
                    size="large"
                    prefix={<LockOutlined style={{ color: "#98A2B3" }} />}
                  />
                )}
              />
            </Form.Item>

            <Form.Item
              label="Nhập lại mật khẩu mới"
              validateStatus={errors.confirmPassword ? "error" : ""}
              help={errors.confirmPassword?.message}
            >
              <Controller
                name="confirmPassword"
                control={control}
                render={({ field }) => (
                  <Input.Password
                    {...field}
                    size="large"
                    prefix={<LockOutlined style={{ color: "#98A2B3" }} />}
                  />
                )}
              />
            </Form.Item>

            <Button type="primary" htmlType="submit" block size="large" loading={mutation.isPending}>
              Đặt lại mật khẩu
            </Button>
          </Form>
        </>
      )}
    </AuthLayout>
  );
}
