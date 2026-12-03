import { zodResolver } from "@hookform/resolvers/zod";
import { AppstoreOutlined, PlusOutlined, SearchOutlined } from "@ant-design/icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Alert,
  Button,
  Card,
  Empty,
  Form,
  Input,
  Modal,
  Select,
  Table,
  message,
} from "antd";
import { useEffect, useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import {
  createCategory,
  deleteCategory,
  getCategories,
  getCategoryDeleteImpact,
  updateCategory,
} from "./categoriesApi";
import type { CategoryRequest, CategoryResponse } from "./types";
import { DELETE_ERROR_MESSAGES, getErrorMessage } from "../../utils/error";
import ConfirmDeleteButton from "../../components/ConfirmDeleteButton";
import PageHeader from "../../components/PageHeader";

const categorySchema = z.object({
  name: z.string().min(1, "Vui lòng nhập tên danh mục"),
  slug: z
    .string()
    .min(1, "Vui lòng nhập slug")
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Slug chỉ gồm chữ thường, số và dấu gạch ngang"),
  description: z.string().optional(),
  parentId: z.number().nullable().optional(),
});

type CategoryForm = z.infer<typeof categorySchema>;

const emptyValues: CategoryForm = {
  name: "",
  slug: "",
  description: "",
  parentId: null,
};

export default function CategoriesAdminPage() {
  const queryClient = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CategoryResponse | null>(null);
  const [keyword, setKeyword] = useState("");

  const {
    data: categories,
    isLoading,
    isError,
  } = useQuery({
    queryKey: ["categories"],
    queryFn: getCategories,
  });

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CategoryForm>({
    resolver: zodResolver(categorySchema),
    defaultValues: emptyValues,
  });

  useEffect(() => {
    if (modalOpen) {
      reset(
        editing
          ? {
              name: editing.name,
              slug: editing.slug,
              description: editing.description ?? "",
              parentId: editing.parentId,
            }
          : emptyValues
      );
    }
  }, [modalOpen, editing, reset]);

  const saveMutation = useMutation({
    mutationFn: (values: CategoryForm) => {
      const payload: CategoryRequest = {
        name: values.name,
        slug: values.slug,
        description: values.description || undefined,
        parentId: values.parentId ?? null,
      };
      return editing ? updateCategory(editing.id, payload) : createCategory(payload);
    },
    onSuccess: () => {
      message.success(editing ? "Cập nhật danh mục thành công" : "Tạo danh mục thành công");
      queryClient.invalidateQueries({ queryKey: ["categories"] });
      setModalOpen(false);
      setEditing(null);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: ({ id, confirm }: { id: number; confirm: boolean }) => deleteCategory(id, confirm),
    onSuccess: () => {
      message.success("Đã xóa danh mục");
      queryClient.invalidateQueries({ queryKey: ["categories"] });
    },
    onError: (error) => {
      message.error(getErrorMessage(error, "Xóa danh mục thất bại", DELETE_ERROR_MESSAGES));
    },
  });

  const parentOptions = useMemo(
    () =>
      (categories ?? [])
        .filter((c) => c.id !== editing?.id)
        .map((c) => ({ label: c.name, value: c.id })),
    [categories, editing]
  );

  const openCreate = () => {
    setEditing(null);
    setModalOpen(true);
  };

  const openEdit = (category: CategoryResponse) => {
    setEditing(category);
    setModalOpen(true);
  };

  const onSubmit = (values: CategoryForm) => saveMutation.mutate(values);

  const filteredCategories = useMemo(() => {
    const list = categories ?? [];
    const q = keyword.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (c) => c.name.toLowerCase().includes(q) || c.slug.toLowerCase().includes(q)
    );
  }, [categories, keyword]);

  return (
    <div>
      <PageHeader
        icon={<AppstoreOutlined />}
        title="Quản lý danh mục"
        subtitle={`${categories?.length ?? 0} danh mục`}
        action={
          <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
            Thêm danh mục
          </Button>
        }
      />

      {isError && (
        <Alert
          type="error"
          message="Không thể tải danh sách danh mục."
          style={{ marginBottom: 16 }}
        />
      )}

      <Card
        styles={{ body: { padding: "16px 0 0" } }}
        title={
          <Input
            allowClear
            placeholder="Tìm theo tên hoặc slug..."
            prefix={<SearchOutlined style={{ color: "#98A2B3" }} />}
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            style={{ maxWidth: 320 }}
          />
        }
      >
        <Table
          rowKey="id"
          loading={isLoading}
          dataSource={filteredCategories}
          pagination={false}
          scroll={{ x: 720 }}
          locale={{
            emptyText: (
              <Empty
                description={keyword ? "Không tìm thấy danh mục phù hợp" : "Chưa có danh mục nào"}
              />
            ),
          }}
          columns={[
          { title: "Tên danh mục", dataIndex: "name" },
          { title: "Slug", dataIndex: "slug" },
          {
            title: "Danh mục cha",
            dataIndex: "parentId",
            render: (parentId: number | null) =>
              categories?.find((c) => c.id === parentId)?.name ?? "—",
          },
          { title: "Mô tả", dataIndex: "description", render: (v: string | null) => v ?? "—" },
          {
            title: "Thao tác",
            key: "actions",
            width: 180,
            render: (_: unknown, record: CategoryResponse) => (
              <div style={{ display: "flex", gap: 8 }}>
                <Button size="small" onClick={() => openEdit(record)}>
                  Sửa
                </Button>
                <ConfirmDeleteButton
                  entityLabel="danh mục"
                  name={record.name}
                  fetchImpact={() => getCategoryDeleteImpact(record.id)}
                  onDelete={(confirm) => deleteMutation.mutateAsync({ id: record.id, confirm })}
                  note="Các khóa học thuộc danh mục (và danh mục con) sẽ bị xóa cùng nội dung, ghi danh, đánh giá của chúng. Đơn hàng, giao dịch và thu nhập giảng viên vẫn được giữ lại."
                  buttonProps={{ size: "small" }}
                />
              </div>
            ),
          },
        ]}
        />
      </Card>

      <Modal
        title={editing ? "Sửa danh mục" : "Thêm danh mục"}
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        onOk={handleSubmit(onSubmit)}
        confirmLoading={saveMutation.isPending}
        okText={editing ? "Cập nhật" : "Tạo mới"}
        cancelText="Hủy"
        destroyOnHidden
      >
        {saveMutation.isError && (
          <Alert
            type="error"
            message="Lưu danh mục thất bại. Vui lòng thử lại."
            style={{ marginBottom: 16 }}
          />
        )}
        <Form layout="vertical">
          <Form.Item
            label="Tên danh mục"
            validateStatus={errors.name ? "error" : ""}
            help={errors.name?.message}
          >
            <Controller name="name" control={control} render={({ field }) => <Input {...field} />} />
          </Form.Item>

          <Form.Item
            label="Slug"
            validateStatus={errors.slug ? "error" : ""}
            help={errors.slug?.message}
          >
            <Controller name="slug" control={control} render={({ field }) => <Input {...field} />} />
          </Form.Item>

          <Form.Item label="Mô tả">
            <Controller
              name="description"
              control={control}
              render={({ field }) => <Input.TextArea {...field} rows={3} />}
            />
          </Form.Item>

          <Form.Item label="Danh mục cha">
            <Controller
              name="parentId"
              control={control}
              render={({ field }) => (
                <Select
                  {...field}
                  allowClear
                  placeholder="Không có"
                  options={parentOptions}
                  value={field.value ?? undefined}
                  onChange={(value) => field.onChange(value ?? null)}
                />
              )}
            />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
