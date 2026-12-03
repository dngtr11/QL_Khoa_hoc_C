import {
  ArrowLeftOutlined,
  CheckCircleFilled,
  ClockCircleOutlined,
  CloseCircleFilled,
  FieldTimeOutlined,
  LeftOutlined,
  RedoOutlined,
  RightOutlined,
  TrophyOutlined,
} from "@ant-design/icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Alert,
  Avatar,
  Button,
  Card,
  Checkbox,
  Empty,
  Grid,
  Input,
  Popconfirm,
  Progress,
  Radio,
  Skeleton,
  Space,
  Table,
  Tag,
  Typography,
  message,
} from "antd";
import { useEffect, useState, useRef, type ReactNode } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { BRAND } from "../../theme";
import { getErrorMessage } from "../../utils/error";
import { getAttempt, getMyAttempts, getQuiz, startAttempt, submitAttempt } from "./quizzesApi";
import type {
  AnswerResponse,
  AttemptQuestion,
  AttemptResponse,
  AttemptSummary,
  SubmitAttemptRequest,
} from "./types";

const NAV_WIDTH = 300;

function formatDuration(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const mm = Math.floor(totalSeconds / 60)
    .toString()
    .padStart(2, "0");
  const ss = (totalSeconds % 60).toString().padStart(2, "0");
  return `${mm}:${ss}`;
}

function AnswerLabel({
  answer,
  isGraded,
  selectedIds,
}: {
  answer: AnswerResponse;
  isGraded: boolean;
  selectedIds: number[];
}) {
  const selected = selectedIds.includes(answer.id);
  if (!isGraded) {
    return <span>{answer.content}</span>;
  }
  let icon: ReactNode = null;
  if (answer.isCorrect === true) {
    icon = <CheckCircleFilled style={{ color: "#16A34A", marginRight: 6 }} />;
  } else if (answer.isCorrect === false && selected) {
    icon = <CloseCircleFilled style={{ color: "#DC2626", marginRight: 6 }} />;
  }
  return (
    <span>
      {icon}
      {answer.content}
      {selected && (
        <Tag style={{ marginLeft: 8 }} color="processing">
          Đã chọn
        </Tag>
      )}
    </span>
  );
}

export default function QuizAttemptPage() {
  const { quizId: quizIdParam } = useParams<{ quizId: string }>();
  const quizId = quizIdParam ? Number(quizIdParam) : undefined;
  const [searchParams] = useSearchParams();
  const lessonIdParam = searchParams.get("lessonId");
  const lessonId = lessonIdParam ? Number(lessonIdParam) : undefined;
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const screens = Grid.useBreakpoint();
  const isMobile = !screens.md;

  const [attempt, setAttempt] = useState<AttemptResponse | null>(null);
  const [selections, setSelections] = useState<Record<number, number[]>>({});
  const [textAnswers, setTextAnswers] = useState<Record<number, string>>({});
  const [currentIndex, setCurrentIndex] = useState(0);
  const [startError, setStartError] = useState<string | null>(null);
  const [isLoadingAttemptDetail, setIsLoadingAttemptDetail] = useState(false);
  const [nowTick, setNowTick] = useState(() => Date.now());
  const autoSubmittedRef = useRef(false);

  // Full quiz meta (title, passScore, timeLimitMinutes, maxAttempts) is only
  // ever exposed by the backend via GET /lessons/{lessonId}/quiz - the
  // contract has no GET /quizzes/{id}. CourseLearnPage links here with
  // ?lessonId= so we can fetch it up front; without that (e.g. a bookmarked
  // or refreshed URL with no lessonId) we fall back to whatever an attempt
  // (in-progress or from the "view" history action) tells us, and just omit
  // maxAttempts client-side check in that case.
  const { data: quizMeta, isLoading: isLoadingQuizMeta } = useQuery({
    queryKey: ["quiz-meta", lessonId],
    queryFn: () => getQuiz(lessonId!),
    enabled: lessonId !== undefined,
    retry: false,
  });

  const { data: attempts, isLoading: isLoadingAttempts } = useQuery({
    queryKey: ["my-attempts", quizId],
    queryFn: () => getMyAttempts(quizId!),
    enabled: quizId !== undefined,
  });

  const quizTitle = quizMeta?.title ?? attempt?.quizTitle ?? `Bài kiểm tra #${quizId}`;
  const passScore = quizMeta?.passScore ?? attempt?.passScore ?? null;
  const timeLimitMinutes = quizMeta?.timeLimitMinutes ?? attempt?.timeLimitMinutes ?? null;
  const maxAttempts = quizMeta?.maxAttempts ?? null;

  const attemptCount = attempts?.length ?? 0;
  const maxAttemptsReached = maxAttempts !== null && attemptCount >= maxAttempts;

  const invalidateAttempts = () => {
    queryClient.invalidateQueries({ queryKey: ["my-attempts", quizId] });
  };

  const startMutation = useMutation({
    mutationFn: () => startAttempt(quizId!),
    onSuccess: (started) => {
      setAttempt(started);
      setSelections({});
      setTextAnswers({});
      setCurrentIndex(0);
      setStartError(null);
      autoSubmittedRef.current = false;
      invalidateAttempts();
    },
    onError: (err) => {
      setStartError(getErrorMessage(err, "Không thể bắt đầu bài làm. Vui lòng thử lại."));
    },
  });

  const submitMutation = useMutation({
    mutationFn: () => {
      const payload: SubmitAttemptRequest = {
        answers: attempt!.questions.map((q) =>
          q.type === "SHORT_ANSWER"
            ? { questionId: q.id, textAnswer: textAnswers[q.id] ?? "" }
            : { questionId: q.id, selectedAnswerIds: selections[q.id] ?? [] }
        ),
      };
      return submitAttempt(attempt!.id, payload);
    },
    onSuccess: (graded) => {
      setAttempt(graded);
      setCurrentIndex(0);
      invalidateAttempts();
      message.success("Đã nộp bài");
    },
    onError: (err) => {
      message.error(getErrorMessage(err, "Nộp bài thất bại. Vui lòng thử lại."));
    },
  });

  async function handleViewAttempt(id: number) {
    setIsLoadingAttemptDetail(true);
    try {
      const data = await getAttempt(id);
      setAttempt(data);
      setSelections(Object.fromEntries(data.questions.map((q) => [q.id, q.selectedAnswerIds])));
      setTextAnswers(Object.fromEntries(data.questions.map((q) => [q.id, q.textAnswer ?? ""])));
      setCurrentIndex(0);
      autoSubmittedRef.current = data.status !== "IN_PROGRESS";
    } catch (err) {
      message.error(getErrorMessage(err, "Không thể tải bài làm."));
    } finally {
      setIsLoadingAttemptDetail(false);
    }
  }

  function handleSelectionChange(question: AttemptQuestion, value: number[]) {
    setSelections((prev) => ({ ...prev, [question.id]: value }));
  }

  function handleTextAnswerChange(question: AttemptQuestion, value: string) {
    setTextAnswers((prev) => ({ ...prev, [question.id]: value }));
  }

  function isQuestionAnswered(question: AttemptQuestion): boolean {
    if (question.type === "SHORT_ANSWER") {
      return (textAnswers[question.id] ?? "").trim().length > 0;
    }
    return (selections[question.id]?.length ?? 0) > 0;
  }

  const isEditable = attempt?.status === "IN_PROGRESS";

  // Live countdown ticker - only runs while an in-progress, timed attempt is
  // open. Deadline is derived from the server's `startedAt` + timeLimitMinutes
  // so it survives a page refresh mid-attempt (never a fresh client timer).
  useEffect(() => {
    if (!attempt || attempt.status !== "IN_PROGRESS" || attempt.timeLimitMinutes === null) {
      return;
    }
    const interval = setInterval(() => setNowTick(Date.now()), 1000);
    return () => clearInterval(interval);
  }, [attempt?.id, attempt?.status, attempt?.timeLimitMinutes]);

  const deadline =
    attempt && attempt.timeLimitMinutes !== null
      ? new Date(attempt.startedAt).getTime() + attempt.timeLimitMinutes * 60000
      : null;
  const remainingMs = deadline !== null ? Math.max(0, deadline - nowTick) : null;
  const isTimeCritical = remainingMs !== null && remainingMs < 60000;

  // Auto-submit exactly once when the countdown reaches zero.
  useEffect(() => {
    if (
      remainingMs === 0 &&
      attempt?.status === "IN_PROGRESS" &&
      !autoSubmittedRef.current &&
      !submitMutation.isPending
    ) {
      autoSubmittedRef.current = true;
      message.warning("Đã hết thời gian làm bài. Hệ thống tự động nộp bài của bạn.");
      submitMutation.mutate();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remainingMs, attempt?.status]);

  if (quizId === undefined) {
    return <Alert type="error" message="Thiếu mã bài kiểm tra." />;
  }

  const isLoadingMeta = isLoadingAttempts || (lessonId !== undefined && isLoadingQuizMeta);
  const isGraded = attempt?.status === "GRADED";
  const totalQuestions = attempt?.questions.length ?? 0;
  const answeredCount = attempt ? attempt.questions.filter(isQuestionAnswered).length : 0;
  const answeredPercent = totalQuestions > 0 ? Math.round((answeredCount / totalQuestions) * 100) : 0;
  const currentQuestion = attempt?.questions[currentIndex];

  return (
    <div
      style={{
        height: isMobile ? "auto" : "100vh",
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        overflow: isMobile ? "visible" : "hidden",
        background: BRAND.bodyBg,
      }}
    >
      {/* Top bar — deliberately outside the normal site chrome (see
          router.tsx), same distraction-free "exam mode" idea as the course
          video player. */}
      <div
        style={{
          height: 56,
          flexShrink: 0,
          position: "sticky",
          top: 0,
          zIndex: 10,
          display: "flex",
          alignItems: "center",
          gap: 14,
          padding: "0 16px",
          background: BRAND.siderBg,
          color: "#fff",
        }}
      >
        <Button
          type="text"
          icon={<ArrowLeftOutlined style={{ color: "#fff" }} />}
          onClick={() => navigate(-1)}
        />
        <Typography.Text strong style={{ color: "#fff", flex: 1, minWidth: 0 }} ellipsis={{ tooltip: quizTitle }}>
          {quizTitle}
        </Typography.Text>
        {isEditable && remainingMs !== null && (
          <Tag
            icon={<FieldTimeOutlined />}
            color={isTimeCritical ? "red" : "processing"}
            style={{ fontSize: 14, padding: "4px 12px", fontWeight: 600, marginInlineEnd: 0 }}
          >
            {formatDuration(remainingMs)}
          </Tag>
        )}
      </div>

      {!attempt && !isLoadingMeta && (
        <div
          style={{
            flex: 1,
            width: "100%",
            overflowY: isMobile ? "visible" : "auto",
          }}
        >
        <div style={{ maxWidth: 720, margin: "0 auto", padding: 24 }}>
          {/* ---- No active attempt: quiz info + history ---- */}
          <Card style={{ marginBottom: 16, borderRadius: 14 }}>
            <Typography.Title level={4} style={{ marginTop: 0 }}>
              {quizTitle}
            </Typography.Title>
            <Space size={20} wrap style={{ marginBottom: 20 }}>
              {passScore !== null && (
                <Space size={6}>
                  <TrophyOutlined style={{ color: BRAND.primary }} />
                  <Typography.Text>Điểm đạt: {passScore}/100</Typography.Text>
                </Space>
              )}
              {timeLimitMinutes !== null && (
                <Space size={6}>
                  <ClockCircleOutlined style={{ color: BRAND.primary }} />
                  <Typography.Text>Thời gian làm bài: {timeLimitMinutes} phút</Typography.Text>
                </Space>
              )}
              <Space size={6}>
                <RedoOutlined style={{ color: BRAND.primary }} />
                <Typography.Text>Số lần làm tối đa: {maxAttempts ?? "Không giới hạn"}</Typography.Text>
              </Space>
            </Space>

            {startError && (
              <Alert
                type="error"
                message={startError}
                closable
                onClose={() => setStartError(null)}
                style={{ marginBottom: 16 }}
              />
            )}

            {maxAttemptsReached ? (
              <Alert
                type="warning"
                showIcon
                message="Bạn đã đạt số lần làm bài tối đa cho bài kiểm tra này."
              />
            ) : (
              <Button
                type="primary"
                size="large"
                block
                loading={startMutation.isPending}
                onClick={() => startMutation.mutate()}
              >
                Bắt đầu làm bài
              </Button>
            )}
          </Card>

          <Card title="Lịch sử làm bài" style={{ borderRadius: 14 }}>
            <Table
              rowKey="id"
              loading={isLoadingAttempts}
              dataSource={attempts ?? []}
              pagination={false}
              locale={{ emptyText: <Empty description="Chưa có lần làm bài nào" /> }}
              columns={[
                {
                  title: "Lần",
                  key: "attemptNo",
                  render: (_: unknown, __: AttemptSummary, index: number) => index + 1,
                },
                { title: "Điểm", dataIndex: "score", render: (v: number | null) => v ?? "—" },
                {
                  title: "Kết quả",
                  dataIndex: "passed",
                  render: (passed: boolean | null) =>
                    passed === null ? (
                      <Tag>Chưa chấm</Tag>
                    ) : (
                      <Tag color={passed ? "green" : "red"}>{passed ? "Đạt" : "Không đạt"}</Tag>
                    ),
                },
                {
                  title: "Ngày nộp",
                  dataIndex: "submittedAt",
                  render: (v: string | null) => (v ? new Date(v).toLocaleString("vi-VN") : "Chưa nộp"),
                },
                {
                  title: "Thao tác",
                  key: "actions",
                  render: (_: unknown, record: AttemptSummary) => (
                    <Button
                      size="small"
                      loading={isLoadingAttemptDetail}
                      onClick={() => handleViewAttempt(record.id)}
                    >
                      Xem
                    </Button>
                  ),
                },
              ]}
            />
          </Card>
        </div>
        </div>
      )}

      {isLoadingMeta && !attempt && (
        <div style={{ flex: 1, width: "100%", overflowY: isMobile ? "visible" : "auto" }}>
          <div style={{ maxWidth: 720, margin: "0 auto", padding: 24 }}>
            <Skeleton active />
          </div>
        </div>
      )}

      {/* ---- Taking / reviewing an attempt: one question at a time, like a
          real exam screen, with a navigator panel to jump between questions
          instead of an endless scroll of every question at once. ---- */}
      {attempt && currentQuestion && (
        <div
          style={{
            flex: 1,
            display: "flex",
            flexDirection: isMobile ? "column" : "row",
            overflow: isMobile ? "visible" : "hidden",
          }}
        >
          {/* Left column: scrollable question content + a prev/next bar
              pinned to the bottom of the column (not right after the
              question), so it stays in the same screen position no matter
              how long or short the current question's content is. */}
          <div
            style={{
              flex: 1,
              minWidth: 0,
              display: "flex",
              flexDirection: "column",
              overflow: isMobile ? "visible" : "hidden",
            }}
          >
            <div
              style={{
                flex: 1,
                overflowY: isMobile ? "visible" : "auto",
                padding: isMobile ? 16 : 24,
              }}
            >
              <div style={{ maxWidth: 720, margin: "0 auto" }}>
              <Space style={{ marginBottom: 16 }} align="center" wrap>
                <Button size="small" onClick={() => setAttempt(null)}>
                  ← Danh sách lần làm bài
                </Button>
                {!isEditable && !isGraded && (
                  <Tag color="processing">Đang được chấm điểm</Tag>
                )}
              </Space>

              {isGraded && (
                <Card style={{ marginBottom: 16, borderRadius: 14 }}>
                  <Space size={24} wrap style={{ width: "100%", justifyContent: "center" }}>
                    <Progress
                      type="circle"
                      percent={attempt.score ?? 0}
                      size={110}
                      status={attempt.passed ? "success" : "exception"}
                    />
                    <div style={{ textAlign: "left", maxWidth: 340 }}>
                      <Space align="center" size={8}>
                        {attempt.passed ? (
                          <TrophyOutlined style={{ fontSize: 20, color: "#16A34A" }} />
                        ) : (
                          <RedoOutlined style={{ fontSize: 18, color: "#DC2626" }} />
                        )}
                        <Typography.Title
                          level={4}
                          style={{ margin: 0, color: attempt.passed ? "#16A34A" : "#DC2626" }}
                        >
                          {attempt.passed ? "Đạt yêu cầu" : "Chưa đạt yêu cầu"}
                        </Typography.Title>
                      </Space>
                      <Typography.Paragraph style={{ marginBottom: 4, marginTop: 8 }}>
                        Điểm của bạn: <strong>{attempt.score ?? 0}/100</strong>
                        {attempt.passScore !== null && (
                          <>
                            {" "}
                            · Đạt tối thiểu: <strong>{attempt.passScore}%</strong>
                          </>
                        )}
                      </Typography.Paragraph>
                    </div>
                  </Space>
                </Card>
              )}

              <Card
                style={{
                  borderRadius: 12,
                  borderLeft: `4px solid ${
                    isGraded
                      ? currentQuestion.correct
                        ? "#16A34A"
                        : "#DC2626"
                      : isQuestionAnswered(currentQuestion)
                        ? BRAND.primary
                        : "#EEF0F6"
                  }`,
                }}
                title={
                  <Space align="start">
                    <Avatar
                      size="small"
                      style={{
                        backgroundColor: isQuestionAnswered(currentQuestion) ? BRAND.primary : "#94A3B8",
                        flexShrink: 0,
                      }}
                    >
                      {currentIndex + 1}
                    </Avatar>
                    <span>{currentQuestion.content}</span>
                  </Space>
                }
                extra={
                  <Space>
                    {currentQuestion.points !== null && <Tag color="blue">{currentQuestion.points} điểm</Tag>}
                    {isGraded && (
                      <Tag color={currentQuestion.correct ? "green" : "red"}>
                        {currentQuestion.correct ? "Đúng" : "Sai"}
                      </Tag>
                    )}
                  </Space>
                }
              >
                {currentQuestion.type === "SINGLE_CHOICE" ? (
                  <Radio.Group
                    disabled={!isEditable}
                    value={selections[currentQuestion.id]?.[0]}
                    onChange={(e) => handleSelectionChange(currentQuestion, [e.target.value])}
                  >
                    <Space direction="vertical">
                      {currentQuestion.answers.map((answer) => (
                        <Radio key={answer.id} value={answer.id}>
                          <AnswerLabel
                            answer={answer}
                            isGraded={isGraded}
                            selectedIds={selections[currentQuestion.id] ?? []}
                          />
                        </Radio>
                      ))}
                    </Space>
                  </Radio.Group>
                ) : currentQuestion.type === "MULTIPLE_CHOICE" ? (
                  <Checkbox.Group
                    disabled={!isEditable}
                    value={selections[currentQuestion.id] ?? []}
                    onChange={(value) => handleSelectionChange(currentQuestion, value as number[])}
                  >
                    <Space direction="vertical">
                      {currentQuestion.answers.map((answer) => (
                        <Checkbox key={answer.id} value={answer.id}>
                          <AnswerLabel
                            answer={answer}
                            isGraded={isGraded}
                            selectedIds={selections[currentQuestion.id] ?? []}
                          />
                        </Checkbox>
                      ))}
                    </Space>
                  </Checkbox.Group>
                ) : currentQuestion.type === "TRUE_FALSE" ? (
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                    {currentQuestion.answers.map((answer) => {
                      const isSelected = (selections[currentQuestion.id] ?? []).includes(answer.id);
                      const showCorrect = isGraded && answer.isCorrect === true;
                      const showWrongSelected = isGraded && answer.isCorrect === false && isSelected;
                      return (
                        <Button
                          key={answer.id}
                          block
                          size="large"
                          disabled={!isEditable}
                          type={isSelected ? "primary" : "default"}
                          danger={showWrongSelected}
                          onClick={() => isEditable && handleSelectionChange(currentQuestion, [answer.id])}
                          style={{
                            height: 56,
                            fontSize: 16,
                            fontWeight: 600,
                            ...(showCorrect ? { borderColor: "#16A34A", color: "#16A34A" } : {}),
                          }}
                        >
                          {answer.content}
                          {showCorrect && <CheckCircleFilled style={{ marginLeft: 8, color: "#16A34A" }} />}
                          {showWrongSelected && <CloseCircleFilled style={{ marginLeft: 8 }} />}
                        </Button>
                      );
                    })}
                  </div>
                ) : (
                  // SHORT_ANSWER
                  <div>
                    <Input
                      disabled={!isEditable}
                      placeholder="Nhập câu trả lời của bạn"
                      value={textAnswers[currentQuestion.id] ?? ""}
                      onChange={(e) => handleTextAnswerChange(currentQuestion, e.target.value)}
                    />
                    {isGraded && (
                      <Space direction="vertical" size={4} style={{ marginTop: 12 }}>
                        <Space wrap>
                          <Typography.Text type="secondary">Câu trả lời của bạn:</Typography.Text>
                          <Tag
                            color={currentQuestion.correct ? "green" : "red"}
                            icon={currentQuestion.correct ? <CheckCircleFilled /> : <CloseCircleFilled />}
                          >
                            {(textAnswers[currentQuestion.id] ?? "").trim() || "(bỏ trống)"}
                          </Tag>
                        </Space>
                        {currentQuestion.answers.length > 0 && (
                          <Space wrap>
                            <Typography.Text type="secondary">Đáp án đúng:</Typography.Text>
                            {currentQuestion.answers.map((a) => (
                              <Tag key={a.id} color="green">
                                {a.content}
                              </Tag>
                            ))}
                          </Space>
                        )}
                      </Space>
                    )}
                  </div>
                )}
              </Card>
              </div>
            </div>

            {/* Fixed at the bottom of the left column — always in the same
                screen position regardless of how tall the question above is,
                instead of sitting right after the (variable-height) content. */}
            <div
              style={{
                flexShrink: 0,
                borderTop: "1px solid #EEF0F6",
                background: "#fff",
                padding: isMobile ? "12px 16px" : "12px 24px",
              }}
            >
              <div
                style={{
                  maxWidth: 720,
                  margin: "0 auto",
                  display: "flex",
                  justifyContent: "space-between",
                }}
              >
                <Button
                  icon={<LeftOutlined />}
                  disabled={currentIndex === 0}
                  onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                >
                  Câu trước
                </Button>
                <Button
                  type="primary"
                  iconPosition="end"
                  icon={<RightOutlined />}
                  disabled={currentIndex >= totalQuestions - 1}
                  onClick={() => setCurrentIndex((i) => Math.min(totalQuestions - 1, i + 1))}
                >
                  Câu tiếp theo
                </Button>
              </div>
            </div>
          </div>

          {/* Navigator panel — progress + jump-to-question grid + submit,
              always visible regardless of which question is on screen. */}
          <div
            style={{
              width: isMobile ? "100%" : NAV_WIDTH,
              flexShrink: 0,
              borderTop: isMobile ? "1px solid #EEF0F6" : "none",
              borderLeft: isMobile ? "none" : "1px solid #EEF0F6",
              background: "#fff",
              padding: 20,
              overflowY: isMobile ? "visible" : "auto",
            }}
          >
            {isEditable && (
              <div style={{ marginBottom: 16 }}>
                <Typography.Text strong>
                  Đã trả lời {answeredCount}/{totalQuestions} câu
                </Typography.Text>
                <Progress
                  percent={answeredPercent}
                  showInfo={false}
                  strokeColor={BRAND.primary}
                  style={{ marginTop: 8 }}
                />
              </div>
            )}
            <Typography.Text type="secondary" style={{ display: "block", marginBottom: 8, fontSize: 12 }}>
              DANH SÁCH CÂU HỎI
            </Typography.Text>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(6, 1fr)", gap: 8, marginBottom: 20 }}>
              {attempt.questions.map((q, idx) => {
                const answered = isQuestionAnswered(q);
                const isCurrent = idx === currentIndex;
                let type: "primary" | "default" = answered ? "primary" : "default";
                let danger = false;
                if (isGraded) {
                  type = "default";
                  danger = !q.correct;
                }
                return (
                  <Button
                    key={q.id}
                    size="small"
                    type={type}
                    danger={danger}
                    onClick={() => setCurrentIndex(idx)}
                    style={{
                      ...(isCurrent ? { outline: `2px solid ${BRAND.primary}`, outlineOffset: 1 } : {}),
                      ...(isGraded
                        ? q.correct
                          ? { background: "#EAF7EE", borderColor: "#16A34A", color: "#16A34A" }
                          : { background: "#FDECEC" }
                        : {}),
                    }}
                  >
                    {idx + 1}
                  </Button>
                );
              })}
            </div>

            {isEditable && (
              <Popconfirm
                title="Nộp bài"
                description={(() => {
                  const unansweredCount = attempt.questions.filter((q) => !isQuestionAnswered(q)).length;
                  return unansweredCount > 0
                    ? `Bạn còn ${unansweredCount} câu chưa trả lời. Chắc chắn nộp bài?`
                    : "Bạn chắc chắn muốn nộp bài?";
                })()}
                okText="Nộp bài"
                cancelText="Hủy"
                onConfirm={() => submitMutation.mutate()}
              >
                <Button type="primary" size="large" block loading={submitMutation.isPending}>
                  Nộp bài
                </Button>
              </Popconfirm>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
