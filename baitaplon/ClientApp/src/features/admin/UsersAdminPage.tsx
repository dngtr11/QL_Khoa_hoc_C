import { zodResolver } from "@hookform/resolvers/zod";
import { KeyOutlined, PlusOutlined, TeamOutlined } from "@ant-design/icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Alert,
  Avatar,
  Button,
  Card,
  Empty,
  Form,
  Input,
  Modal,
  Select,
  Space,
  Table,
  Tag,
  Typography,
  message,
} from "antd";
import { useEffect, useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import { useDebouncedValue } from "../../hooks/useDebouncedValue";
import { ACCOUNT_ERROR_MESSAGES, DELETE_ERROR_MESSAGES, getErrorMessage } from "../../utils/error";
import {
  createUser,
  deleteUser,
  getUserDeleteImpact,
  getUsers,
  resetUserPassword,
  updateUser,
} from "./usersApi";
import {
  USER_ROLES,
  USER_ROLE_COLORS,
  USER_ROLE_LABELS,
  type AdminUserResponse,
  type UserRole,
} from "./users-types";
import ConfirmDeleteButton from "../../components/ConfirmDeleteButton";
import PageHeader from "../../components/PageHeader";
import { BRAND } from "../../theme";

const PAGE_SIZE = 10;

// Backend ErrorCode -> thông báo tiếng Việt cho các lỗi thường gặp khi xóa tài khoản.
const DELETE_USER_ERROR_MESSAGES: Record<string, string> = {
  ...DELETE_ERROR_MESSAGES,
  "38": "Không thể tự xóa tài khoản của chính mình.",
  "39": "Không thể xóa quản trị viên cuối cùng.",
};

const createUserSchema = z.object({
  username: z.string().min(1, "Vui lòng nhập tên đăng nhập"),
  password: z.string().min(6, "Mật khẩu phải có ít nhất 6 ký tự"),
  fullName: z.string().min(1, "Vui lòng nhập họ và tên"),
  email: z.string().email("Email không hợp lệ").optional().or(z.literal("")),
  role: z.string().min(1, "Vui lòng chọn vai trò"),
});

type CreateUserForm = z.infer<typeof createUserSchema>;

const emptyCreateValues: CreateUserForm = {
  username: "",
  password: "",
  fullName: "",
  email: "",
  role: "",
};

const editUserSchema = z.object({
  fullName: z.string().min(1, "Vui lòng nhập họ và tên"),
  email: z.string().email("Email không hợp lệ").optional().or(z.literal("")),
  role: z.string().min(1, "Vui lòng chọn vai trò"),
});

type EditUserForm = z.infer<typeof editUserSchema>;

const passwordResetSchema = z
  .object({
    newPassword: z.string().min(6, "Mật khẩu mới phải có ít nhất 6 ký tự"),
    confirmPassword: z.string().min(1, "Vui lòng xác nhận mật khẩu mới"),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "Mật khẩu xác nhận không khớp",
    path: ["confirmPassword"],
  });

type PasswordResetForm = z.infer<typeof passwordResetSchema>;

const emptyPasswordResetValues: PasswordResetForm = {
  newPassword: "",
  confirmPassword: "",
};

const roleOptions = USER_ROLES.map((role) => ({ label: USER_ROLE_LABELS[role], value: role }));

export default function UsersAdminPage() {
  const queryClient = useQueryClient();
  const [keyword, setKeyword] = useState("");
  const [role, setRole] = useState<string | undefined>(undefined);
  const [pageNumber, setPageNumber] = useState(1);

  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [editing, setEditing] = useState<AdminUserResponse | null>(null);
  const [resettingPassword, setResettingPassword] = useState<AdminUserResponse | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const debouncedKeyword = useDebouncedValue(keyword, 400);

  const searchParams = useMemo(
    () => ({
      keyword: debouncedKeyword || undefined,
      role,
      pageNumber,
      pageSize: PAGE_SIZE,
    }),
    [debouncedKeyword, role, pageNumber]
  );

  const { data, isLoading, isError } = useQuery({
    queryKey: ["admin-users", searchParams],
    queryFn: () => getUsers(searchParams),
  });

  const {
    control: createControl,
    handleSubmit: handleCreateSubmit,
    reset: resetCreate,
    formState: { errors: createErrors },
  } = useForm<CreateUserForm>({
    resolver: zodResolver(createUserSchema),
    defaultValues: emptyCreateValues,
  });

  const {
    control: editControl,
    handleSubmit: handleEditSubmit,
    reset: resetEdit,
    formState: { errors: editErrors },
  } = useForm<EditUserForm>({
    resolver: zodResolver(editUserSchema),
    defaultValues: { fullName: "", email: "", role: "" },
  });

  const {
    control: passwordControl,
    handleSubmit: handlePasswordSubmit,
    reset: resetPasswordForm,
    formState: { errors: passwordErrors },
  } = useForm<PasswordResetForm>({
    resolver: zodResolver(passwordResetSchema),
    defaultValues: emptyPasswordResetValues,
  });

  useEffect(() => {
    if (createModalOpen) {
      resetCreate(emptyCreateValues);
      setFormError(null);
    }
  }, [createModalOpen, resetCreate]);

  useEffect(() => {
    if (editing) {
      resetEdit({
        fullName: editing.fullName,
        email: editing.email ?? "",
        role: editing.roles[0] ?? "",
      });
      setFormError(null);
    }
  }, [editing, resetEdit]);

  useEffect(() => {
    if (resettingPassword) {
      resetPasswordForm(emptyPasswordResetValues);
      setFormError(null);
    }
  }, [resettingPassword, resetPasswordForm]);

  const createMutation = useMutation({
    mutationFn: (values: CreateUserForm) =>
      createUser({
        username: values.username,
        password: values.password,
        fullName: values.fullName,
        email: values.email || undefined,
        role: values.role,
      }),
    onSuccess: () => {
      message.success("Tạo người dùng thành công");
      queryClient.invalidateQueries({ queryKey: ["admin-users"] });
      setCreateModalOpen(false);
    },
    onError: (error) => {
      setFormError(
        getErrorMessage(error, "Tạo người dùng thất bại. Vui lòng thử lại.", ACCOUNT_ERROR_MESSAGES)
      );
    },
  });

  const editMutation = useMutation({
    mutationFn: (values: EditUserForm) =>
      updateUser(editing!.id, {
        fullName: values.fullName,
        email: values.email || undefined,
        role: values.role,
      }),
    onSuccess: () => {
      message.success("Cập nhật người dùng thành công");
      queryClient.invalidateQueries({ queryKey: ["admin-users"] });
      setEditing(null);
    },
    onError: (error) => {
      setFormError(
        getErrorMessage(error, "Cập nhật người dùng thất bại. Vui lòng thử lại.", ACCOUNT_ERROR_MESSAGES)
      );
    },
  });

  const resetPasswordMutation = useMutation({
    mutationFn: (values: PasswordResetForm) =>
      resetUserPassword(resettingPassword!.id, { newPassword: values.newPassword }),
    onSuccess: () => {
      message.success("Đặt lại mật khẩu thành công");
      setResettingPassword(null);
    },
    onError: (error) => {
      setFormError(getErrorMessage(error, "Đặt lại mật khẩu thất bại. Vui lòng thử lại."));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: ({ id, confirm }: { id: string; confirm: boolean }) => deleteUser(id, confirm),
    onSuccess: () => {
      message.success("Đã xóa người dùng");
      queryClient.invalidateQueries({ queryKey: ["admin-users"] });
    },
    onError: (error) => {
      message.error(
        getErrorMessage(
          error,
          "Xóa người dùng thất bại. Vui lòng thử lại.",
          DELETE_USER_ERROR_MESSAGES
        )
      );
    },
  });

  return (
    <div>
      <PageHeader
        icon={<TeamOutlined />}
        title="Quản lý người dùng"
        subtitle={`${data?.totalElements ?? 0} người dùng`}
        action={
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setCreateModalOpen(true)}>
            Thêm người dùng
          </Button>
        }
      />

      {isError && (
        <Alert
          type="error"
          message="Không thể tải danh sách người dùng."
          style={{ marginBottom: 16 }}
        />
      )}

      <Card
        styles={{ body: { padding: "16px 0 0" } }}
        title={
          <Space wrap>
            <Input.Search
              allowClear
              placeholder="Tìm theo tên đăng nhập, họ tên, email..."
              style={{ width: 280 }}
              value={keyword}
              onChange={(e) => {
                setKeyword(e.target.value);
                setPageNumber(1);
              }}
            />
            <Select
              allowClear
              placeholder="Tất cả vai trò"
              style={{ width: 180 }}
              options={roleOptions}
              value={role}
              onChange={(value) => {
                setRole(value);
                setPageNumber(1);
              }}
            />
          </Space>
        }
      >
      <Table
        rowKey="id"
        loading={isLoading}
        dataSource={data?.content ?? []}
        scroll={{ x: 900 }}
        locale={{
          emptyText: (
            <Empty description={keyword || role ? "Không tìm thấy người dùng phù hợp" : "Chưa có người dùng nào"} />
          ),
        }}
        pagination={{
          current: pageNumber,
          pageSize: PAGE_SIZE,
          total: data?.totalElements ?? 0,
          onChange: setPageNumber,
          showSizeChanger: false,
        }}
        columns={[
          {
            title: "Người dùng",
            key: "user",
            render: (_: unknown, record: AdminUserResponse) => (
              <Space>
                <Avatar style={{ background: BRAND.primary, flexShrink: 0 }}>
                  {(record.fullName || record.username).charAt(0).toUpperCase()}
                </Avatar>
                <div>
                  <Typography.Text strong style={{ display: "block" }}>
                    {record.fullName || record.username}
                  </Typography.Text>
                  <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                    @{record.username}
                  </Typography.Text>
                </div>
              </Space>
            ),
          },
          { title: "Email", dataIndex: "email", render: (v: string | null) => v ?? "—" },
          {
            title: "Vai trò",
            dataIndex: "roles",
            render: (roles: string[]) => (
              <Space wrap>
                {roles.map((r) => (
                  <Tag key={r} color={USER_ROLE_COLORS[r as UserRole] ?? "default"}>
                    {USER_ROLE_LABELS[r as UserRole] ?? r}
                  </Tag>
                ))}
              </Space>
            ),
          },
          {
            title: "Thao tác",
            key: "actions",
            width: 280,
            render: (_: unknown, record: AdminUserResponse) => (
              <Space wrap>
                <Button size="small" onClick={() => setEditing(record)}>
                  Sửa
                </Button>
                <Button size="small" icon={<KeyOutlined />} onClick={() => setResettingPassword(record)}>
                  Đổi mật khẩu
                </Button>
                <ConfirmDeleteButton
                  entityLabel="người dùng"
                  name={record.fullName || record.username}
                  fetchImpact={() => getUserDeleteImpact(record.id)}
                  onDelete={(confirm) => deleteMutation.mutateAsync({ id: record.id, confirm })}
                  note="Nếu là giảng viên, các khóa học của người này cũng bị xóa. Đơn hàng, giao dịch, thu nhập, ví và yêu cầu rút tiền vẫn được giữ lại để đối soát."
                  buttonProps={{ size: "small" }}
                />
              </Space>
            ),
          },
        ]}
      />
      </Card>

      <Modal
        title="Thêm người dùng"
        open={createModalOpen}
        onCancel={() => setCreateModalOpen(false)}
        onOk={handleCreateSubmit((values) => createMutation.mutate(values))}
        confirmLoading={createMutation.isPending}
        okText="Tạo mới"
        cancelText="Hủy"
        destroyOnHidden
      >
        {formError && createModalOpen && (
          <Alert type="error" message={formError} style={{ marginBottom: 16 }} />
        )}
        <Form layout="vertical">
          <Form.Item
            label="Tên đăng nhập"
            validateStatus={createErrors.username ? "error" : ""}
            help={createErrors.username?.message}
          >
            <Controller
              name="username"
              control={createControl}
              render={({ field }) => <Input {...field} />}
            />
          </Form.Item>

          <Form.Item
            label="Mật khẩu"
            validateStatus={createErrors.password ? "error" : ""}
            help={createErrors.password?.message}
          >
            <Controller
              name="password"
              control={createControl}
              render={({ field }) => <Input.Password {...field} />}
            />
          </Form.Item>

          <Form.Item
            label="Họ và tên"
            validateStatus={createErrors.fullName ? "error" : ""}
            help={createErrors.fullName?.message}
          >
            <Controller
              name="fullName"
              control={createControl}
              render={({ field }) => <Input {...field} />}
            />
          </Form.Item>

          <Form.Item
            label="Email"
            validateStatus={createErrors.email ? "error" : ""}
            help={createErrors.email?.message}
          >
            <Controller
              name="email"
              control={createControl}
              render={({ field }) => <Input {...field} />}
            />
          </Form.Item>

          <Form.Item
            label="Vai trò"
            validateStatus={createErrors.role ? "error" : ""}
            help={createErrors.role?.message}
          >
            <Controller
              name="role"
              control={createControl}
              render={({ field }) => <Select {...field} options={roleOptions} placeholder="Chọn vai trò" />}
            />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title="Sửa người dùng"
        open={!!editing}
        onCancel={() => setEditing(null)}
        onOk={handleEditSubmit((values) => editMutation.mutate(values))}
        confirmLoading={editMutation.isPending}
        okText="Cập nhật"
        cancelText="Hủy"
        destroyOnHidden
      >
        {formError && !!editing && (
          <Alert type="error" message={formError} style={{ marginBottom: 16 }} />
        )}
        <Form layout="vertical">
          <Form.Item label="Tên đăng nhập">
            <Input value={editing?.username} disabled />
          </Form.Item>

          <Form.Item
            label="Họ và tên"
            validateStatus={editErrors.fullName ? "error" : ""}
            help={editErrors.fullName?.message}
          >
            <Controller
              name="fullName"
              control={editControl}
              render={({ field }) => <Input {...field} />}
            />
          </Form.Item>

          <Form.Item
            label="Email"
            validateStatus={editErrors.email ? "error" : ""}
            help={editErrors.email?.message}
          >
            <Controller
              name="email"
              control={editControl}
              render={({ field }) => <Input {...field} />}
            />
          </Form.Item>

          <Form.Item
            label="Vai trò"
            validateStatus={editErrors.role ? "error" : ""}
            help={editErrors.role?.message}
          >
            <Controller
              name="role"
              control={editControl}
              render={({ field }) => <Select {...field} options={roleOptions} placeholder="Chọn vai trò" />}
            />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={`Đổi mật khẩu — ${resettingPassword?.username ?? ""}`}
        open={!!resettingPassword}
        onCancel={() => setResettingPassword(null)}
        onOk={handlePasswordSubmit((values) => resetPasswordMutation.mutate(values))}
        confirmLoading={resetPasswordMutation.isPending}
        okText="Đổi mật khẩu"
        cancelText="Hủy"
        destroyOnHidden
      >
        {formError && !!resettingPassword && (
          <Alert type="error" message={formError} style={{ marginBottom: 16 }} />
        )}
        <Form layout="vertical">
          <Form.Item
            label="Mật khẩu mới"
            validateStatus={passwordErrors.newPassword ? "error" : ""}
            help={passwordErrors.newPassword?.message}
          >
            <Controller
              name="newPassword"
              control={passwordControl}
              render={({ field }) => <Input.Password {...field} />}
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
              render={({ field }) => <Input.Password {...field} />}
            />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
