import { ArrowLeftOutlined, InboxOutlined, PictureOutlined } from "@ant-design/icons";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Alert,
  Button,
  Card,
  Col,
  Divider,
  Form,
  Input,
  InputNumber,
  Row,
  Select,
  Skeleton,
  Tag,
  Typography,
  Upload,
  message,
} from "antd";
import { useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { Link, useNavigate, useParams } from "react-router-dom";
import { z } from "zod";
import { getCategories } from "../admin/categoriesApi";
import { uploadFile } from "./filesApi";
import { createCourse, getCourse, updateCourse } from "./coursesApi";
import { COURSE_LEVEL_LABELS, COURSE_LEVELS } from "./types";
import type { CourseRequest } from "./types";
import { formatCurrencyVnd } from "../../utils/format";

const courseSchema = z.object({
  title: z.string().min(1, "Vui lòng nhập tiêu đề"),
  slug: z
    .string()
    .min(1, "Vui lòng nhập slug")
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Slug chỉ gồm chữ thường, số và dấu gạch ngang"),
  shortDescription: z.string().optional(),
  description: z.string().optional(),
  thumbnailUrl: z.string().optional(),
  price: z.number({ error: "Vui lòng nhập giá" }).positive("Giá phải lớn hơn 0"),
  discountPrice: z
    .number()
    .positive("Giá khuyến mãi phải lớn hơn 0")
    .nullable()
    .optional(),
  level: z.enum(["BEGINNER", "INTERMEDIATE", "ADVANCED"], {
    error: "Vui lòng chọn trình độ",
  }),
  categoryId: z.number({ error: "Vui lòng chọn danh mục" }).min(1, "Vui lòng chọn danh mục"),
});

type CourseForm = z.infer<typeof courseSchema>;

const defaultValues: CourseForm = {
  title: "",
  slug: "",
  shortDescription: "",
  description: "",
  thumbnailUrl: "",
  price: 0,
  discountPrice: null,
  level: "BEGINNER",
  categoryId: 0,
};

export default function CourseFormPage() {
  const { id } = useParams<{ id: string }>();
  const isEdit = Boolean(id);
  const courseId = id ? Number(id) : undefined;
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [uploadingThumbnail, setUploadingThumbnail] = useState(false);

  const { data: categories } = useQuery({
    queryKey: ["categories"],
    queryFn: getCategories,
  });

  const { data: course, isLoading: isLoadingCourse } = useQuery({
    queryKey: ["course", courseId],
    queryFn: () => getCourse(courseId!),
    enabled: isEdit && courseId !== undefined,
  });

  const {
    control,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors },
  } = useForm<CourseForm>({
    resolver: zodResolver(courseSchema),
    defaultValues,
  });

  const thumbnailUrl = watch("thumbnailUrl");
  const price = watch("price");
  const discountPrice = watch("discountPrice");
  const discountPercent =
    price > 0 && discountPrice ? Math.round(100 - (discountPrice / price) * 100) : null;

  useEffect(() => {
    if (course) {
      reset({
        title: course.title,
        slug: course.slug,
        shortDescription: course.shortDescription ?? "",
        description: course.description ?? "",
        thumbnailUrl: course.thumbnailUrl ?? "",
        price: course.price,
        discountPrice: course.discountPrice,
        level: course.level,
        categoryId: course.categoryId,
      });
    }
  }, [course, reset]);

  const mutation = useMutation({
    mutationFn: (values: CourseForm) => {
      const payload: CourseRequest = {
        title: values.title,
        slug: values.slug,
        shortDescription: values.shortDescription || undefined,
        description: values.description || undefined,
        thumbnailUrl: values.thumbnailUrl || undefined,
        price: values.price,
        discountPrice: values.discountPrice ?? undefined,
        level: values.level,
        categoryId: values.categoryId,
      };
      return isEdit && courseId !== undefined
        ? updateCourse(courseId, payload)
        : createCourse(payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["my-courses"] });
      queryClient.invalidateQueries({ queryKey: ["courses"] });
      navigate("/my-courses");
    },
  });

  const onSubmit = (values: CourseForm) => mutation.mutate(values);

  const categoryOptions = (categories ?? []).map((c) => ({ label: c.name, value: c.id }));

  const handleThumbnailUpload = async (file: File) => {
    setUploadingThumbnail(true);
    try {
      const url = await uploadFile(file, "courses");
      setValue("thumbnailUrl", url, { shouldDirty: true });
      message.success("Tải ảnh bìa lên thành công");
    } catch {
      message.error("Tải ảnh lên thất bại. Bạn có thể dán URL ảnh thủ công bên dưới.");
    } finally {
      setUploadingThumbnail(false);
    }
    return false; // prevent antd's default auto-upload behaviour
  };

  if (isEdit && isLoadingCourse) {
    return <Skeleton active />;
  }

  return (
    <div>
      <Link
        to="/my-courses"
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: 6,
          color: "#667085",
          fontSize: 13,
          marginBottom: 12,
        }}
      >
        <ArrowLeftOutlined /> Khóa học của tôi
      </Link>

      <Card style={{ maxWidth: 820 }}>
      <Typography.Title level={4}>
        {isEdit ? "Sửa khóa học" : "Tạo khóa học"}
      </Typography.Title>

      {mutation.isError && (
        <Alert
          type="error"
          message="Lưu khóa học thất bại. Vui lòng kiểm tra lại thông tin."
          style={{ marginBottom: 16 }}
        />
      )}

      <Form layout="vertical" onFinish={handleSubmit(onSubmit)}>
        <Form.Item
          label="Tiêu đề"
          validateStatus={errors.title ? "error" : ""}
          help={errors.title?.message}
        >
          <Controller name="title" control={control} render={({ field }) => <Input {...field} />} />
        </Form.Item>

        <Form.Item
          label="Slug"
          validateStatus={errors.slug ? "error" : ""}
          help={errors.slug?.message}
        >
          <Controller name="slug" control={control} render={({ field }) => <Input {...field} />} />
        </Form.Item>

        <Form.Item label="Mô tả ngắn">
          <Controller
            name="shortDescription"
            control={control}
            render={({ field }) => <Input {...field} />}
          />
        </Form.Item>

        <Form.Item label="Mô tả chi tiết">
          <Controller
            name="description"
            control={control}
            render={({ field }) => <Input.TextArea {...field} rows={4} />}
          />
        </Form.Item>

        <Divider titlePlacement="left" plain>
          Ảnh bìa khóa học
        </Divider>

        <Upload.Dragger
          multiple={false}
          showUploadList={false}
          accept="image/*"
          disabled={uploadingThumbnail}
          beforeUpload={handleThumbnailUpload}
          style={{
            padding: thumbnailUrl ? 0 : "16px 0",
            overflow: "hidden",
            background: thumbnailUrl ? "#000" : undefined,
          }}
        >
          {thumbnailUrl ? (
            <div style={{ position: "relative" }}>
              <img
                src={thumbnailUrl}
                alt="Xem trước ảnh bìa"
                style={{ width: "100%", height: 200, objectFit: "cover", display: "block" }}
              />
              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  background: "rgba(0,0,0,0.35)",
                  color: "#fff",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  opacity: 0,
                  transition: "opacity 0.2s",
                }}
                onMouseEnter={(e) => (e.currentTarget.style.opacity = "1")}
                onMouseLeave={(e) => (e.currentTarget.style.opacity = "0")}
              >
                {uploadingThumbnail ? "Đang tải lên..." : "Nhấn hoặc kéo ảnh mới để thay đổi"}
              </div>
            </div>
          ) : (
            <>
              <p className="ant-upload-drag-icon" style={{ margin: "4px 0" }}>
                {uploadingThumbnail ? <PictureOutlined /> : <InboxOutlined />}
              </p>
              <p className="ant-upload-text" style={{ fontSize: 13 }}>
                {uploadingThumbnail ? "Đang tải lên..." : "Nhấn hoặc kéo ảnh vào đây"}
              </p>
            </>
          )}
        </Upload.Dragger>

        <Form.Item
          label="Hoặc dán URL ảnh"
          style={{ marginTop: 12 }}
        >
          <Controller
            name="thumbnailUrl"
            control={control}
            render={({ field }) => <Input {...field} placeholder="https://..." />}
          />
        </Form.Item>

        <Divider titlePlacement="left" plain style={{ marginTop: 24 }}>
          Giá bán
        </Divider>

        <Row gutter={16}>
          <Col xs={24} sm={12}>
            <Form.Item
              label="Giá gốc (đ)"
              validateStatus={errors.price ? "error" : ""}
              help={errors.price?.message}
            >
              <Controller
                name="price"
                control={control}
                render={({ field }) => (
                  <InputNumber
                    {...field}
                    min={0}
                    step={10000}
                    style={{ width: "100%" }}
                    formatter={(v) => `${v}`.replace(/\B(?=(\d{3})+(?!\d))/g, ",")}
                    value={field.value}
                    onChange={(value) => field.onChange(value ?? 0)}
                  />
                )}
              />
            </Form.Item>
          </Col>
          <Col xs={24} sm={12}>
            <Form.Item
              label="Giá khuyến mãi (đ) — để trống nếu không giảm giá"
              validateStatus={errors.discountPrice ? "error" : ""}
              help={errors.discountPrice?.message}
            >
              <Controller
                name="discountPrice"
                control={control}
                render={({ field }) => (
                  <InputNumber
                    min={0}
                    step={10000}
                    style={{ width: "100%" }}
                    formatter={(v) => `${v}`.replace(/\B(?=(\d{3})+(?!\d))/g, ",")}
                    value={field.value ?? undefined}
                    onChange={(value) => field.onChange(value ?? null)}
                  />
                )}
              />
            </Form.Item>
          </Col>
        </Row>
        {discountPercent !== null && discountPercent > 0 && (
          <Typography.Paragraph style={{ marginTop: -8 }}>
            Học viên sẽ thấy:{" "}
            <Typography.Text delete type="secondary">
              {formatCurrencyVnd(price)}
            </Typography.Text>{" "}
            <Typography.Text strong style={{ color: "#DC2626" }}>
              {formatCurrencyVnd(discountPrice ?? 0)}
            </Typography.Text>{" "}
            <Tag color="red">-{discountPercent}%</Tag>
          </Typography.Paragraph>
        )}

        <Divider titlePlacement="left" plain style={{ marginTop: 8 }}>
          Phân loại
        </Divider>

        <Row gutter={16}>
          <Col xs={24} sm={12}>
            <Form.Item
              label="Trình độ"
              validateStatus={errors.level ? "error" : ""}
              help={errors.level?.message}
            >
              <Controller
                name="level"
                control={control}
                render={({ field }) => (
                  <Select
                    {...field}
                    options={COURSE_LEVELS.map((l) => ({ label: COURSE_LEVEL_LABELS[l], value: l }))}
                  />
                )}
              />
            </Form.Item>
          </Col>
          <Col xs={24} sm={12}>
            <Form.Item
              label="Danh mục"
              validateStatus={errors.categoryId ? "error" : ""}
              help={errors.categoryId?.message}
            >
              <Controller
                name="categoryId"
                control={control}
                render={({ field }) => (
                  <Select
                    {...field}
                    placeholder="Chọn danh mục"
                    options={categoryOptions}
                    value={field.value || undefined}
                    onChange={(value) => field.onChange(value)}
                  />
                )}
              />
            </Form.Item>
          </Col>
        </Row>

        <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
          <Button type="primary" htmlType="submit" loading={mutation.isPending}>
            {isEdit ? "Cập nhật" : "Tạo khóa học"}
          </Button>
          <Button onClick={() => navigate("/my-courses")}>Hủy</Button>
        </div>
      </Form>
      </Card>
    </div>
  );
}
