import { zodResolver } from "@hookform/resolvers/zod";
import {
  CheckCircleFilled,
  CloseCircleOutlined,
  FileTextOutlined,
  PlusOutlined,
} from "@ant-design/icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Alert,
  Button,
  Card,
  Checkbox,
  Collapse,
  Empty,
  Form,
  Input,
  InputNumber,
  Modal,
  Radio,
  Select,
  Skeleton,
  Space,
  Tag,
  Typography,
  message,
} from "antd";
import { useEffect, useState } from "react";
import { Controller, useFieldArray, useForm } from "react-hook-form";
import { useNavigate, useParams } from "react-router-dom";
import { z } from "zod";
import PageHeader from "../../components/PageHeader";
import { DELETE_ERROR_MESSAGES, getErrorMessage } from "../../utils/error";
import {
  createQuestion,
  createQuiz,
  deleteQuestion,
  deleteQuiz,
  getQuestionDeleteImpact,
  getQuizDeleteImpact,
  getQuiz,
  updateQuestion,
  updateQuiz,
} from "./quizzesApi";
import {
  QUESTION_TYPES,
  QUESTION_TYPE_LABELS,
  type AnswerRequest,
  type QuestionResponse,
  type QuestionType,
} from "./types";
import ConfirmDeleteButton from "../../components/ConfirmDeleteButton";

const QUESTION_TYPE_COLORS: Record<QuestionType, string> = {
  SINGLE_CHOICE: "blue",
  MULTIPLE_CHOICE: "purple",
  TRUE_FALSE: "cyan",
  SHORT_ANSWER: "gold",
};

// ---- Quiz meta form ----

const quizSchema = z.object({
  title: z.string().min(1, "Vui lòng nhập tiêu đề bài kiểm tra"),
  passScore: z.number().nullable().optional(),
  timeLimitMinutes: z.number().nullable().optional(),
  maxAttempts: z.number().nullable().optional(),
});

type QuizForm = z.infer<typeof quizSchema>;

const emptyQuizValues: QuizForm = {
  title: "",
  passScore: null,
  timeLimitMinutes: null,
  maxAttempts: null,
};

// ---- Question form ----

const answerSchema = z.object({
  content: z.string().min(1, "Vui lòng nhập nội dung đáp án"),
  isCorrect: z.boolean(),
});

const shortAnswerSchema = z.object({
  content: z.string(),
});

const questionSchema = z
  .object({
    content: z.string().min(1, "Vui lòng nhập nội dung câu hỏi"),
    type: z.enum(["SINGLE_CHOICE", "MULTIPLE_CHOICE", "TRUE_FALSE", "SHORT_ANSWER"], {
      error: "Vui lòng chọn loại câu hỏi",
    }),
    points: z.number().nullable().optional(),
    orderIndex: z.number().nullable().optional(),
    // Used for SINGLE_CHOICE / MULTIPLE_CHOICE.
    answers: z.array(answerSchema),
    // Used for TRUE_FALSE: true = "Đúng" is the correct answer.
    truePicked: z.boolean(),
    // Used for SHORT_ANSWER: every row is an accepted phrasing.
    shortAnswers: z.array(shortAnswerSchema),
  })
  .superRefine((data, ctx) => {
    if (data.type === "SINGLE_CHOICE" || data.type === "MULTIPLE_CHOICE") {
      if (data.answers.length < 2) {
        ctx.addIssue({ code: "custom", path: ["answers"], message: "Cần ít nhất 2 đáp án" });
      } else if (!data.answers.some((a) => a.isCorrect)) {
        ctx.addIssue({
          code: "custom",
          path: ["answers"],
          message: "Phải chọn ít nhất một đáp án đúng",
        });
      }
    } else if (data.type === "SHORT_ANSWER") {
      const filled = data.shortAnswers.filter((a) => a.content.trim().length > 0);
      if (filled.length < 1) {
        ctx.addIssue({
          code: "custom",
          path: ["shortAnswers"],
          message: "Cần ít nhất 1 đáp án được chấp nhận",
        });
      }
    }
  });

type QuestionForm = z.infer<typeof questionSchema>;

const emptyQuestionValues: QuestionForm = {
  content: "",
  type: "SINGLE_CHOICE",
  points: 1,
  orderIndex: null,
  answers: [
    { content: "", isCorrect: false },
    { content: "", isCorrect: false },
  ],
  truePicked: true,
  shortAnswers: [{ content: "" }],
};

export default function QuizEditorPage() {
  const { lessonId: lessonIdParam } = useParams<{ lessonId: string }>();
  const lessonId = lessonIdParam ? Number(lessonIdParam) : undefined;
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const {
    data: quiz,
    isLoading,
    isError,
  } = useQuery({
    queryKey: ["quiz-editor", lessonId],
    queryFn: () => getQuiz(lessonId!),
    enabled: lessonId !== undefined,
    retry: false,
  });

  const invalidateQuiz = () => {
    queryClient.invalidateQueries({ queryKey: ["quiz-editor", lessonId] });
  };

  // ---- Quiz meta form ----
  const {
    control: quizControl,
    handleSubmit: handleQuizSubmit,
    reset: resetQuizForm,
    formState: { errors: quizErrors },
  } = useForm<QuizForm>({
    resolver: zodResolver(quizSchema),
    defaultValues: emptyQuizValues,
  });

  useEffect(() => {
    resetQuizForm(
      quiz
        ? {
            title: quiz.title,
            passScore: quiz.passScore,
            timeLimitMinutes: quiz.timeLimitMinutes,
            maxAttempts: quiz.maxAttempts,
          }
        : emptyQuizValues
    );
  }, [quiz, resetQuizForm]);

  const quizMutation = useMutation({
    mutationFn: (values: QuizForm) => {
      const payload = {
        title: values.title,
        passScore: values.passScore ?? undefined,
        timeLimitMinutes: values.timeLimitMinutes ?? undefined,
        maxAttempts: values.maxAttempts ?? undefined,
      };
      return quiz ? updateQuiz(quiz.id, payload) : createQuiz(lessonId!, payload);
    },
    onSuccess: () => {
      message.success(quiz ? "Cập nhật bài kiểm tra thành công" : "Tạo bài kiểm tra thành công");
      invalidateQuiz();
    },
    onError: (err) => {
      message.error(getErrorMessage(err, "Lưu bài kiểm tra thất bại. Vui lòng thử lại."));
    },
  });

  const deleteQuizMutation = useMutation({
    mutationFn: (confirm: boolean) => deleteQuiz(quiz!.id, confirm),
    onSuccess: () => {
      message.success("Đã xóa bộ đề");
      invalidateQuiz();
    },
    onError: (err) => {
      message.error(
        getErrorMessage(err, "Xóa bộ đề thất bại. Vui lòng thử lại.", DELETE_ERROR_MESSAGES)
      );
    },
  });

  // ---- Question modal state ----
  const [questionModalOpen, setQuestionModalOpen] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState<QuestionResponse | null>(null);

  const openCreateQuestion = () => {
    setEditingQuestion(null);
    setQuestionModalOpen(true);
  };
  const openEditQuestion = (question: QuestionResponse) => {
    setEditingQuestion(question);
    setQuestionModalOpen(true);
  };
  const closeQuestionModal = () => {
    setQuestionModalOpen(false);
    setEditingQuestion(null);
  };

  const {
    control: questionControl,
    handleSubmit: handleQuestionSubmit,
    reset: resetQuestionForm,
    setValue: setQuestionValue,
    watch: watchQuestion,
    formState: { errors: questionErrors },
  } = useForm<QuestionForm>({
    resolver: zodResolver(questionSchema),
    defaultValues: emptyQuestionValues,
  });

  const {
    fields: answerFields,
    append: appendAnswer,
    remove: removeAnswer,
  } = useFieldArray({
    control: questionControl,
    name: "answers",
  });

  const {
    fields: shortAnswerFields,
    append: appendShortAnswer,
    remove: removeShortAnswer,
  } = useFieldArray({
    control: questionControl,
    name: "shortAnswers",
  });

  const watchedType = watchQuestion("type");
  const watchedAnswers = watchQuestion("answers");

  useEffect(() => {
    if (questionModalOpen) {
      resetQuestionForm(
        editingQuestion
          ? {
              content: editingQuestion.content,
              type: editingQuestion.type,
              points: editingQuestion.points,
              orderIndex: editingQuestion.orderIndex,
              answers:
                editingQuestion.type === "SINGLE_CHOICE" ||
                editingQuestion.type === "MULTIPLE_CHOICE"
                  ? editingQuestion.answers.map((a) => ({
                      content: a.content,
                      isCorrect: !!a.isCorrect,
                    }))
                  : emptyQuestionValues.answers,
              truePicked:
                editingQuestion.type === "TRUE_FALSE"
                  ? (editingQuestion.answers.find((a) => a.content === "Đúng")?.isCorrect ??
                    editingQuestion.answers[0]?.isCorrect ??
                    true)
                  : true,
              shortAnswers:
                editingQuestion.type === "SHORT_ANSWER" && editingQuestion.answers.length > 0
                  ? editingQuestion.answers.map((a) => ({ content: a.content }))
                  : emptyQuestionValues.shortAnswers,
            }
          : emptyQuestionValues
      );
    }
  }, [questionModalOpen, editingQuestion, resetQuestionForm]);

  const questionMutation = useMutation({
    mutationFn: (values: QuestionForm) => {
      let answers: AnswerRequest[];
      if (values.type === "TRUE_FALSE") {
        answers = [
          { content: "Đúng", isCorrect: values.truePicked },
          { content: "Sai", isCorrect: !values.truePicked },
        ];
      } else if (values.type === "SHORT_ANSWER") {
        answers = values.shortAnswers
          .filter((a) => a.content.trim().length > 0)
          .map((a) => ({ content: a.content, isCorrect: true }));
      } else {
        answers = values.answers.map((a) => ({ content: a.content, isCorrect: a.isCorrect }));
      }
      const payload = {
        content: values.content,
        type: values.type,
        points: values.points ?? undefined,
        orderIndex: values.orderIndex ?? undefined,
        answers,
      };
      return editingQuestion
        ? updateQuestion(editingQuestion.id, payload)
        : createQuestion(quiz!.id, payload);
    },
    onSuccess: () => {
      message.success(editingQuestion ? "Cập nhật câu hỏi thành công" : "Thêm câu hỏi thành công");
      invalidateQuiz();
      closeQuestionModal();
    },
    onError: (err) => {
      message.error(getErrorMessage(err, "Lưu câu hỏi thất bại. Vui lòng thử lại."));
    },
  });

  const deleteQuestionMutation = useMutation({
    mutationFn: ({ id, confirm }: { id: number; confirm: boolean }) => deleteQuestion(id, confirm),
    onSuccess: () => {
      message.success("Đã xóa câu hỏi");
      invalidateQuiz();
    },
    onError: (err) => {
      message.error(getErrorMessage(err, "Xóa câu hỏi thất bại.", DELETE_ERROR_MESSAGES));
    },
  });

  // When editing a SINGLE_CHOICE question, checking one answer unchecks the
  // rest - a UX nicety only; the form itself still just validates "at least
  // one checked", same as the backend, regardless of question type.
  function handleAnswerCorrectChange(index: number, checked: boolean) {
    setQuestionValue(`answers.${index}.isCorrect`, checked);
    if (checked && watchedType === "SINGLE_CHOICE") {
      watchedAnswers.forEach((_, i) => {
        if (i !== index) {
          setQuestionValue(`answers.${i}.isCorrect`, false);
        }
      });
    }
  }

  const answersError =
    questionErrors.answers && "message" in questionErrors.answers
      ? questionErrors.answers.message
      : questionErrors.answers?.root?.message;

  const shortAnswersError =
    questionErrors.shortAnswers && "message" in questionErrors.shortAnswers
      ? questionErrors.shortAnswers.message
      : questionErrors.shortAnswers?.root?.message;

  if (isLoading) {
    return <Skeleton active />;
  }

  return (
    <div>
      <PageHeader
        icon={<FileTextOutlined />}
        title="Quản lý bài kiểm tra"
        subtitle={`Bài học #${lessonId}`}
      />

      <Card title={quiz ? "Thông tin bài kiểm tra" : "Tạo bài kiểm tra mới"} style={{ marginBottom: 16 }}>
        {isError && !quiz && (
          <Alert
            type="info"
            showIcon
            message="Bài học này chưa có bài kiểm tra. Điền thông tin bên dưới để tạo mới."
            style={{ marginBottom: 16 }}
          />
        )}
        <Form layout="vertical">
          <Form.Item
            label="Tiêu đề"
            validateStatus={quizErrors.title ? "error" : ""}
            help={quizErrors.title?.message}
          >
            <Controller
              name="title"
              control={quizControl}
              render={({ field }) => <Input {...field} placeholder="VD: Kiểm tra chương 1" />}
            />
          </Form.Item>
          <Space size="large" wrap>
            <Form.Item label="Điểm đạt (0-100)">
              <Controller
                name="passScore"
                control={quizControl}
                render={({ field }) => (
                  <InputNumber
                    min={0}
                    max={100}
                    style={{ width: 180 }}
                    value={field.value ?? undefined}
                    onChange={(value) => field.onChange(value ?? null)}
                  />
                )}
              />
            </Form.Item>
            <Form.Item label="Thời gian làm bài (phút)">
              <Controller
                name="timeLimitMinutes"
                control={quizControl}
                render={({ field }) => (
                  <InputNumber
                    min={1}
                    style={{ width: 180 }}
                    value={field.value ?? undefined}
                    onChange={(value) => field.onChange(value ?? null)}
                  />
                )}
              />
            </Form.Item>
            <Form.Item label="Số lần làm tối đa">
              <Controller
                name="maxAttempts"
                control={quizControl}
                render={({ field }) => (
                  <InputNumber
                    min={1}
                    style={{ width: 180 }}
                    value={field.value ?? undefined}
                    onChange={(value) => field.onChange(value ?? null)}
                  />
                )}
              />
            </Form.Item>
          </Space>
          <Space>
            <Button
              type="primary"
              loading={quizMutation.isPending}
              onClick={handleQuizSubmit((values) => quizMutation.mutate(values))}
            >
              {quiz ? "Cập nhật" : "Tạo bài kiểm tra"}
            </Button>
            {quiz && (
              <ConfirmDeleteButton
                entityLabel="bộ đề"
                name={quiz.title}
                fetchImpact={() => getQuizDeleteImpact(quiz.id)}
                onDelete={(confirm) => deleteQuizMutation.mutateAsync(confirm)}
              >
                Xóa bộ đề
              </ConfirmDeleteButton>
            )}
            <Button onClick={() => navigate(-1)}>Quay lại</Button>
          </Space>
        </Form>
      </Card>

      {quiz && (
        <Card
          title={`Danh sách câu hỏi (${quiz.questions.length})`}
          extra={
            <Button type="primary" icon={<PlusOutlined />} onClick={openCreateQuestion}>
              Thêm câu hỏi
            </Button>
          }
        >
          {quiz.questions.length === 0 ? (
            <Empty description="Chưa có câu hỏi nào">
              <Button type="primary" icon={<PlusOutlined />} onClick={openCreateQuestion}>
                Thêm câu hỏi đầu tiên
              </Button>
            </Empty>
          ) : (
            <Collapse
              items={quiz.questions
                .slice()
                .sort((a, b) => (a.orderIndex ?? 0) - (b.orderIndex ?? 0))
                .map((question) => ({
                  key: question.id,
                  label: (
                    <Space>
                      <span>{question.content}</span>
                      <Tag color={QUESTION_TYPE_COLORS[question.type]}>
                        {QUESTION_TYPE_LABELS[question.type]}
                      </Tag>
                      {question.points !== null && <Tag color="blue">{question.points} điểm</Tag>}
                    </Space>
                  ),
                  extra: (
                    <Space onClick={(e) => e.stopPropagation()}>
                      <Button size="small" onClick={() => openEditQuestion(question)}>
                        Sửa
                      </Button>
                      <ConfirmDeleteButton
                        entityLabel="câu hỏi"
                        fetchImpact={() => getQuestionDeleteImpact(question.id)}
                        onDelete={(confirm) =>
                          deleteQuestionMutation.mutateAsync({ id: question.id, confirm })
                        }
                        buttonProps={{ size: "small" }}
                      />
                    </Space>
                  ),
                  children:
                    question.type === "SHORT_ANSWER" ? (
                      question.answers.length === 0 ? (
                        <Typography.Text type="secondary">
                          Chưa cấu hình đáp án được chấp nhận.
                        </Typography.Text>
                      ) : (
                        <Space direction="vertical" style={{ width: "100%" }}>
                          <Typography.Text type="secondary">
                            Các đáp án được chấp nhận:
                          </Typography.Text>
                          <Space wrap>
                            {question.answers.map((answer) => (
                              <Tag key={answer.id} color="gold">
                                {answer.content}
                              </Tag>
                            ))}
                          </Space>
                        </Space>
                      )
                    ) : (
                      <Space direction="vertical" style={{ width: "100%" }}>
                        {question.answers.map((answer) => (
                          <Space key={answer.id}>
                            {answer.isCorrect ? (
                              <CheckCircleFilled style={{ color: "#52c41a" }} />
                            ) : (
                              <CloseCircleOutlined style={{ color: "#d9d9d9" }} />
                            )}
                            <Typography.Text>{answer.content}</Typography.Text>
                          </Space>
                        ))}
                      </Space>
                    ),
                }))}
            />
          )}
        </Card>
      )}

      {/* Question modal */}
      <Modal
        title={editingQuestion ? "Sửa câu hỏi" : "Thêm câu hỏi"}
        open={questionModalOpen}
        onCancel={closeQuestionModal}
        onOk={handleQuestionSubmit((values) => questionMutation.mutate(values))}
        confirmLoading={questionMutation.isPending}
        okText={editingQuestion ? "Cập nhật" : "Thêm"}
        cancelText="Hủy"
        destroyOnHidden
        width={640}
      >
        <Form layout="vertical">
          <Form.Item
            label="Nội dung câu hỏi"
            validateStatus={questionErrors.content ? "error" : ""}
            help={questionErrors.content?.message}
          >
            <Controller
              name="content"
              control={questionControl}
              render={({ field }) => <Input.TextArea {...field} rows={3} />}
            />
          </Form.Item>

          <Space size="large" wrap>
            <Form.Item label="Loại câu hỏi">
              <Controller
                name="type"
                control={questionControl}
                render={({ field }) => (
                  <Select
                    {...field}
                    style={{ width: 220 }}
                    options={QUESTION_TYPES.map((t) => ({ label: QUESTION_TYPE_LABELS[t], value: t }))}
                  />
                )}
              />
            </Form.Item>
            <Form.Item label="Điểm">
              <Controller
                name="points"
                control={questionControl}
                render={({ field }) => (
                  <InputNumber
                    min={0}
                    style={{ width: 120 }}
                    value={field.value ?? undefined}
                    onChange={(value) => field.onChange(value ?? null)}
                  />
                )}
              />
            </Form.Item>
            <Form.Item label="Thứ tự">
              <Controller
                name="orderIndex"
                control={questionControl}
                render={({ field }) => (
                  <InputNumber
                    min={0}
                    style={{ width: 120 }}
                    value={field.value ?? undefined}
                    onChange={(value) => field.onChange(value ?? null)}
                  />
                )}
              />
            </Form.Item>
          </Space>

          {(watchedType === "SINGLE_CHOICE" || watchedType === "MULTIPLE_CHOICE") && (
            <Form.Item
              label="Đáp án"
              validateStatus={answersError ? "error" : ""}
              help={answersError ?? "Tích chọn ô bên trái mỗi đáp án đúng."}
            >
              <Space direction="vertical" style={{ width: "100%" }}>
                {answerFields.map((field, index) => (
                  <Space key={field.id} style={{ width: "100%" }} align="baseline">
                    <Controller
                      name={`answers.${index}.isCorrect`}
                      control={questionControl}
                      render={({ field: checkboxField }) => (
                        <Checkbox
                          checked={checkboxField.value}
                          onChange={(e) => handleAnswerCorrectChange(index, e.target.checked)}
                        />
                      )}
                    />
                    <Controller
                      name={`answers.${index}.content`}
                      control={questionControl}
                      render={({ field: inputField }) => (
                        <Input
                          {...inputField}
                          style={{ width: 380 }}
                          placeholder={`Đáp án ${index + 1}`}
                        />
                      )}
                    />
                    <Button
                      size="small"
                      danger
                      disabled={answerFields.length <= 2}
                      onClick={() => removeAnswer(index)}
                    >
                      Xóa
                    </Button>
                  </Space>
                ))}
                <Button
                  type="dashed"
                  icon={<PlusOutlined />}
                  onClick={() => appendAnswer({ content: "", isCorrect: false })}
                >
                  Thêm đáp án
                </Button>
              </Space>
            </Form.Item>
          )}

          {watchedType === "TRUE_FALSE" && (
            <Form.Item label="Đáp án đúng" help="Chọn phương án đúng cho câu hỏi Đúng/Sai này.">
              <Controller
                name="truePicked"
                control={questionControl}
                render={({ field }) => (
                  <Radio.Group
                    value={field.value}
                    onChange={(e) => field.onChange(e.target.value)}
                  >
                    <Space direction="vertical">
                      <Radio value={true}>Đúng</Radio>
                      <Radio value={false}>Sai</Radio>
                    </Space>
                  </Radio.Group>
                )}
              />
            </Form.Item>
          )}

          {watchedType === "SHORT_ANSWER" && (
            <Form.Item
              label="Đáp án được chấp nhận"
              validateStatus={shortAnswersError ? "error" : ""}
              help={
                shortAnswersError ??
                "Học viên gõ tự do; hệ thống so khớp không phân biệt hoa/thường và khoảng trắng thừa. Có thể thêm nhiều cách viết được chấp nhận."
              }
            >
              <Space direction="vertical" style={{ width: "100%" }}>
                {shortAnswerFields.map((field, index) => (
                  <Space key={field.id} style={{ width: "100%" }} align="baseline">
                    <Controller
                      name={`shortAnswers.${index}.content`}
                      control={questionControl}
                      render={({ field: inputField }) => (
                        <Input
                          {...inputField}
                          style={{ width: 420 }}
                          placeholder={`Đáp án được chấp nhận ${index + 1}`}
                        />
                      )}
                    />
                    <Button
                      size="small"
                      danger
                      disabled={shortAnswerFields.length <= 1}
                      onClick={() => removeShortAnswer(index)}
                    >
                      Xóa
                    </Button>
                  </Space>
                ))}
                <Button
                  type="dashed"
                  icon={<PlusOutlined />}
                  onClick={() => appendShortAnswer({ content: "" })}
                >
                  Thêm đáp án được chấp nhận
                </Button>
              </Space>
            </Form.Item>
          )}
        </Form>
      </Modal>
    </div>
  );
}
