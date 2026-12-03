import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeftOutlined, FolderOutlined, InboxOutlined, PlusOutlined } from "@ant-design/icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Alert,
  Button,
  Collapse,
  Empty,
  Form,
  Input,
  InputNumber,
  Modal,
  Select,
  Skeleton,
  Space,
  Switch,
  Table,
  Tag,
  Typography,
  Upload,
  message,
} from "antd";
import type { UploadProps } from "antd";
import { useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { Link, useNavigate, useParams } from "react-router-dom";
import { z } from "zod";
import PageHeader from "../../components/PageHeader";
import {
  createLesson,
  createSection,
  deleteLesson,
  deleteSection,
  getLessonDeleteImpact,
  getSectionDeleteImpact,
  getCourse,
  getSections,
  updateLesson,
  updateSection,
} from "./coursesApi";
import { uploadFile } from "./filesApi";
import {
  LESSON_TYPES,
  LESSON_TYPE_LABELS,
  type LessonResponse,
  type SectionResponse,
} from "./types";
import { DELETE_ERROR_MESSAGES, getErrorMessage } from "../../utils/error";
import ConfirmDeleteButton from "../../components/ConfirmDeleteButton";

const sectionSchema = z.object({
  title: z.string().min(1, "Vui lòng nhập tiêu đề chương"),
  orderIndex: z.number().nullable().optional(),
});

type SectionForm = z.infer<typeof sectionSchema>;

const lessonSchema = z.object({
  title: z.string().min(1, "Vui lòng nhập tiêu đề bài học"),
  type: z.enum(["VIDEO", "DOCUMENT", "QUIZ"], { error: "Vui lòng chọn loại bài học" }),
  contentUrl: z.string().optional(),
  durationSeconds: z.number().nullable().optional(),
  orderIndex: z.number().nullable().optional(),
  isPreview: z.boolean(),
});

type LessonForm = z.infer<typeof lessonSchema>;

const emptySectionValues: SectionForm = { title: "", orderIndex: null };
const emptyLessonValues: LessonForm = {
  title: "",
  type: "VIDEO",
  contentUrl: "",
  durationSeconds: null,
  orderIndex: null,
  isPreview: false,
};

export default function CourseContentPage() {
  const { id } = useParams<{ id: string }>();
  const courseId = id ? Number(id) : undefined;
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const [sectionModalOpen, setSectionModalOpen] = useState(false);
  const [editingSection, setEditingSection] = useState<SectionResponse | null>(null);

  const [lessonModalOpen, setLessonModalOpen] = useState(false);
  const [editingLesson, setEditingLesson] = useState<LessonResponse | null>(null);
  const [lessonSectionId, setLessonSectionId] = useState<number | null>(null);

  const { data: course, isLoading: isLoadingCourse } = useQuery({
    queryKey: ["course", courseId],
    queryFn: () => getCourse(courseId!),
    enabled: courseId !== undefined,
  });

  const {
    data: sections,
    isLoading: isLoadingSections,
    isError: isSectionsError,
  } = useQuery({
    queryKey: ["sections", courseId],
    queryFn: () => getSections(courseId!),
    enabled: courseId !== undefined,
  });

  const invalidateSections = () => {
    queryClient.invalidateQueries({ queryKey: ["sections", courseId] });
  };

  // ---- Section form ----
  const {
    control: sectionControl,
    handleSubmit: handleSectionSubmit,
    reset: resetSectionForm,
    formState: { errors: sectionErrors },
  } = useForm<SectionForm>({
    resolver: zodResolver(sectionSchema),
    defaultValues: emptySectionValues,
  });

  useEffect(() => {
    if (sectionModalOpen) {
      resetSectionForm(
        editingSection
          ? { title: editingSection.title, orderIndex: editingSection.orderIndex }
          : emptySectionValues
      );
    }
  }, [sectionModalOpen, editingSection, resetSectionForm]);

  const sectionMutation = useMutation({
    mutationFn: (values: SectionForm) => {
      const payload = { title: values.title, orderIndex: values.orderIndex ?? undefined };
      return editingSection
        ? updateSection(editingSection.id, payload)
        : createSection(courseId!, payload);
    },
    onSuccess: () => {
      message.success(editingSection ? "Cập nhật chương thành công" : "Tạo chương thành công");
      invalidateSections();
      setSectionModalOpen(false);
      setEditingSection(null);
    },
    onError: () => message.error("Lưu chương thất bại. Vui lòng thử lại."),
  });

  const deleteSectionMutation = useMutation({
    mutationFn: ({ id, confirm }: { id: number; confirm: boolean }) => deleteSection(id, confirm),
    onSuccess: () => {
      message.success("Đã xóa chương");
      invalidateSections();
    },
    onError: (error) =>
      message.error(getErrorMessage(error, "Xóa chương thất bại", DELETE_ERROR_MESSAGES)),
  });

  const openCreateSection = () => {
    setEditingSection(null);
    setSectionModalOpen(true);
  };
  const openEditSection = (section: SectionResponse) => {
    setEditingSection(section);
    setSectionModalOpen(true);
  };

  // ---- Lesson form ----
  const {
    control: lessonControl,
    handleSubmit: handleLessonSubmit,
    reset: resetLessonForm,
    watch: watchLesson,
    setValue: setLessonValue,
    formState: { errors: lessonErrors },
  } = useForm<LessonForm>({
    resolver: zodResolver(lessonSchema),
    defaultValues: emptyLessonValues,
  });

  const [uploading, setUploading] = useState(false);
  const currentContentUrl = watchLesson("contentUrl");

  useEffect(() => {
    if (lessonModalOpen) {
      resetLessonForm(
        editingLesson
          ? {
              title: editingLesson.title,
              type: editingLesson.type,
              contentUrl: editingLesson.contentUrl ?? "",
              durationSeconds: editingLesson.durationSeconds,
              orderIndex: editingLesson.orderIndex,
              isPreview: editingLesson.isPreview,
            }
          : emptyLessonValues
      );
    }
  }, [lessonModalOpen, editingLesson, resetLessonForm]);

  const lessonMutation = useMutation({
    mutationFn: (values: LessonForm) => {
      const payload = {
        title: values.title,
        type: values.type,
        contentUrl: values.contentUrl || undefined,
        durationSeconds: values.durationSeconds ?? undefined,
        orderIndex: values.orderIndex ?? undefined,
        isPreview: values.isPreview,
      };
      return editingLesson
        ? updateLesson(editingLesson.id, payload)
        : createLesson(lessonSectionId!, payload);
    },
    onSuccess: () => {
      message.success(editingLesson ? "Cập nhật bài học thành công" : "Tạo bài học thành công");
      invalidateSections();
      setLessonModalOpen(false);
      setEditingLesson(null);
      setLessonSectionId(null);
    },
    onError: () => message.error("Lưu bài học thất bại. Vui lòng thử lại."),
  });

  const deleteLessonMutation = useMutation({
    mutationFn: ({ id, confirm }: { id: number; confirm: boolean }) => deleteLesson(id, confirm),
    onSuccess: () => {
      message.success("Đã xóa bài học");
      invalidateSections();
    },
    onError: (error) =>
      message.error(getErrorMessage(error, "Xóa bài học thất bại", DELETE_ERROR_MESSAGES)),
  });

  const openCreateLesson = (sectionId: number) => {
    setEditingLesson(null);
    setLessonSectionId(sectionId);
    setLessonModalOpen(true);
  };
  const openEditLesson = (lesson: LessonResponse) => {
    setEditingLesson(lesson);
    setLessonSectionId(lesson.sectionId);
    setLessonModalOpen(true);
  };

  const uploadProps: UploadProps = {
    multiple: false,
    showUploadList: false,
    beforeUpload: (file) => {
      setUploading(true);
      uploadFile(file)
        .then((url) => {
          setLessonValue("contentUrl", url);
          message.success("Tải tệp lên thành công");
        })
        .catch(() => {
          message.error("Tải tệp lên thất bại. Bạn có thể nhập URL thủ công bên dưới.");
        })
        .finally(() => setUploading(false));
      return false;
    },
  };

  if (isLoadingCourse) {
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

      <PageHeader
        icon={<FolderOutlined />}
        title="Quản lý nội dung"
        subtitle={course?.title ?? `Khóa học #${courseId}`}
        action={
          <Button type="primary" icon={<PlusOutlined />} onClick={openCreateSection}>
            Thêm chương
          </Button>
        }
      />

      {isSectionsError && (
        <Alert
          type="error"
          message="Không thể tải nội dung khóa học."
          style={{ marginBottom: 16 }}
        />
      )}

      {isLoadingSections ? (
        <Skeleton active />
      ) : !sections || sections.length === 0 ? (
        <div style={{ background: "#fff", borderRadius: 14, padding: "48px 20px" }}>
          <Empty description="Chưa có chương nào">
            <Button type="primary" icon={<PlusOutlined />} onClick={openCreateSection}>
              Thêm chương đầu tiên
            </Button>
          </Empty>
        </div>
      ) : (
        <Collapse
          items={sections.map((section) => ({
            key: section.id,
            label: (
              <div
                style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}
              >
                <span>{section.title}</span>
              </div>
            ),
            extra: (
              <Space onClick={(e) => e.stopPropagation()}>
                <Button size="small" onClick={() => openEditSection(section)}>
                  Sửa
                </Button>
                <ConfirmDeleteButton
                  entityLabel="chương"
                  name={section.title}
                  fetchImpact={() => getSectionDeleteImpact(section.id)}
                  onDelete={(confirm) => deleteSectionMutation.mutateAsync({ id: section.id, confirm })}
                  note="Tiến độ học của học viên sẽ được tính lại theo số bài học còn lại."
                  buttonProps={{ size: "small" }}
                />
              </Space>
            ),
            children: (
              <div>
                <Table
                  rowKey="id"
                  size="small"
                  pagination={false}
                  dataSource={section.lessons}
                  columns={[
                    { title: "Tiêu đề", dataIndex: "title" },
                    {
                      title: "Loại",
                      dataIndex: "type",
                      render: (type: LessonResponse["type"]) => (
                        <Tag color={type === "VIDEO" ? "blue" : type === "QUIZ" ? "purple" : "default"}>
                          {LESSON_TYPE_LABELS[type]}
                        </Tag>
                      ),
                    },
                    {
                      title: "Thứ tự",
                      dataIndex: "orderIndex",
                      render: (v: number | null) => v ?? "—",
                    },
                    {
                      title: "Xem thử",
                      dataIndex: "isPreview",
                      render: (v: boolean) =>
                        v ? <Tag color="green">Có</Tag> : <Tag>Không</Tag>,
                    },
                    {
                      title: "Thao tác",
                      key: "actions",
                      width: 260,
                      render: (_: unknown, lesson: LessonResponse) => (
                        <Space wrap>
                          <Button size="small" onClick={() => openEditLesson(lesson)}>
                            Sửa
                          </Button>
                          {lesson.type === "QUIZ" && (
                            <Button
                              size="small"
                              onClick={() => navigate(`/lessons/${lesson.id}/quiz`)}
                            >
                              Quản lý bài kiểm tra
                            </Button>
                          )}
                          <ConfirmDeleteButton
                            entityLabel="bài học"
                            name={lesson.title}
                            fetchImpact={() => getLessonDeleteImpact(lesson.id)}
                            onDelete={(confirm) =>
                              deleteLessonMutation.mutateAsync({ id: lesson.id, confirm })
                            }
                            note="Tiến độ học của học viên sẽ được tính lại theo số bài học còn lại."
                            buttonProps={{ size: "small" }}
                          />
                        </Space>
                      ),
                    },
                  ]}
                />
                <Button
                  type="dashed"
                  icon={<PlusOutlined />}
                  style={{ marginTop: 12 }}
                  onClick={() => openCreateLesson(section.id)}
                >
                  Thêm bài học
                </Button>
              </div>
            ),
          }))}
        />
      )}

      {/* Section modal */}
      <Modal
        title={editingSection ? "Sửa chương" : "Thêm chương"}
        open={sectionModalOpen}
        onCancel={() => setSectionModalOpen(false)}
        onOk={handleSectionSubmit((values) => sectionMutation.mutate(values))}
        confirmLoading={sectionMutation.isPending}
        okText={editingSection ? "Cập nhật" : "Tạo mới"}
        cancelText="Hủy"
        destroyOnHidden
      >
        {sectionMutation.isError && (
          <Alert type="error" message="Lưu chương thất bại." style={{ marginBottom: 16 }} />
        )}
        <Form layout="vertical">
          <Form.Item
            label="Tiêu đề chương"
            validateStatus={sectionErrors.title ? "error" : ""}
            help={sectionErrors.title?.message}
          >
            <Controller
              name="title"
              control={sectionControl}
              render={({ field }) => <Input {...field} />}
            />
          </Form.Item>
          <Form.Item label="Thứ tự">
            <Controller
              name="orderIndex"
              control={sectionControl}
              render={({ field }) => (
                <InputNumber
                  min={0}
                  style={{ width: "100%" }}
                  value={field.value ?? undefined}
                  onChange={(value) => field.onChange(value ?? null)}
                />
              )}
            />
          </Form.Item>
        </Form>
      </Modal>

      {/* Lesson modal */}
      <Modal
        title={editingLesson ? "Sửa bài học" : "Thêm bài học"}
        open={lessonModalOpen}
        onCancel={() => setLessonModalOpen(false)}
        onOk={handleLessonSubmit((values) => lessonMutation.mutate(values))}
        confirmLoading={lessonMutation.isPending}
        okText={editingLesson ? "Cập nhật" : "Tạo mới"}
        cancelText="Hủy"
        destroyOnHidden
      >
        {lessonMutation.isError && (
          <Alert type="error" message="Lưu bài học thất bại." style={{ marginBottom: 16 }} />
        )}
        <Form layout="vertical">
          <Form.Item
            label="Tiêu đề bài học"
            validateStatus={lessonErrors.title ? "error" : ""}
            help={lessonErrors.title?.message}
          >
            <Controller
              name="title"
              control={lessonControl}
              render={({ field }) => <Input {...field} />}
            />
          </Form.Item>

          <Form.Item
            label="Loại bài học"
            validateStatus={lessonErrors.type ? "error" : ""}
            help={lessonErrors.type?.message}
          >
            <Controller
              name="type"
              control={lessonControl}
              render={({ field }) => (
                <Select
                  {...field}
                  options={LESSON_TYPES.map((t) => ({ label: LESSON_TYPE_LABELS[t], value: t }))}
                />
              )}
            />
          </Form.Item>

          <Form.Item label="Nội dung (tải tệp lên)">
            <Upload.Dragger {...uploadProps}>
              <p className="ant-upload-drag-icon">
                <InboxOutlined />
              </p>
              <p className="ant-upload-text">Nhấn hoặc kéo tệp vào đây để tải lên</p>
            </Upload.Dragger>
            {uploading && (
              <Typography.Text type="secondary">Đang tải lên...</Typography.Text>
            )}
            {currentContentUrl && (
              <Typography.Paragraph
                ellipsis
                style={{ marginTop: 8 }}
                type="secondary"
              >
                Tệp hiện tại: {currentContentUrl}
              </Typography.Paragraph>
            )}
          </Form.Item>

          <Form.Item
            label="URL nội dung (nhập thủ công nếu cần)"
            help="Với bài học kiểu Video có thể dán link YouTube (youtube.com/watch?v=... hoặc youtu.be/...), hệ thống tự nhúng khi học viên xem."
          >
            <Controller
              name="contentUrl"
              control={lessonControl}
              render={({ field }) => <Input {...field} placeholder="https://..." />}
            />
          </Form.Item>

          <Form.Item label="Thời lượng (giây)">
            <Controller
              name="durationSeconds"
              control={lessonControl}
              render={({ field }) => (
                <InputNumber
                  min={0}
                  style={{ width: "100%" }}
                  value={field.value ?? undefined}
                  onChange={(value) => field.onChange(value ?? null)}
                />
              )}
            />
          </Form.Item>

          <Form.Item label="Thứ tự">
            <Controller
              name="orderIndex"
              control={lessonControl}
              render={({ field }) => (
                <InputNumber
                  min={0}
                  style={{ width: "100%" }}
                  value={field.value ?? undefined}
                  onChange={(value) => field.onChange(value ?? null)}
                />
              )}
            />
          </Form.Item>

          <Form.Item label="Cho phép xem thử">
            <Controller
              name="isPreview"
              control={lessonControl}
              render={({ field }) => (
                <Switch checked={field.value} onChange={(checked) => field.onChange(checked)} />
              )}
            />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
