import {
  ArrowLeftOutlined,
  CheckCircleFilled,
  ClockCircleOutlined,
  DownOutlined,
  LeftOutlined,
  LockOutlined,
  PlayCircleFilled,
  RightOutlined,
} from "@ant-design/icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, Collapse, Empty, Grid, Skeleton, Space, Tag, Typography, message } from "antd";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { getSections } from "../courses/coursesApi";
import { getErrorMessage } from "../../utils/error";
import { getQuiz } from "../quizzes/quizzesApi";
import { BRAND } from "../../theme";
import { getCourseProgress, updateLessonProgress } from "./learningApi";
import { ENROLLMENT_STATUS_LABELS, type LessonProgressResponse, type LessonProgressStatus } from "./types";

// Before the viewer clicks play, the raw YouTube iframe shows YouTube's own
// "cued" overlay: its own red play button and a "Watch on YouTube" badge —
// neither is configurable via embed parameters. Instead of loading the
// iframe up front, show the video's real thumbnail (fetched straight from
// YouTube, so it's still an accurate preview of the content) with our own
// play button drawn on top, and only mount the real iframe (with
// autoplay=1) once clicked — so YouTube's own red button/badge never
// actually renders.
function YouTubeEmbed({
  embedUrl,
  thumbnailUrl,
  title,
}: {
  embedUrl: string;
  thumbnailUrl: string;
  title: string;
}) {
  const [playing, setPlaying] = useState(false);

  if (!playing) {
    return (
      <div
        onClick={() => setPlaying(true)}
        style={{
          position: "absolute",
          inset: 0,
          cursor: "pointer",
          // "cover" (crop to fill) instead of "contain" (letterbox) — this is
          // just a preview poster, not the real video, so cropping slightly
          // to fill the whole player area looks far better than black bars.
          background: `#000 url(${thumbnailUrl}) center / cover no-repeat`,
        }}
      >
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: "rgba(0,0,0,0.15)",
          }}
        >
          <div
            style={{
              width: 68,
              height: 68,
              borderRadius: "50%",
              background: BRAND.primary,
              boxShadow: "0 4px 18px rgba(0,0,0,0.5)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <PlayCircleFilled style={{ fontSize: 30, color: "#fff" }} />
          </div>
        </div>
      </div>
    );
  }

  return (
    <iframe
      src={`${embedUrl}&autoplay=1`}
      title={title}
      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
      allowFullScreen
      style={{ position: "absolute", inset: 0, width: "100%", height: "100%", border: 0 }}
    />
  );
}

// A plain <video src="..."> tag can only play direct video files (mp4, webm...)
// — it can't play a YouTube *page* URL like youtu.be/ID or
// youtube.com/watch?v=ID, since those aren't video files at all. Detect the
// common YouTube URL shapes instructors are likely to paste and derive both
// the embeddable player URL and the video's real thumbnail image from the
// same video ID; returns null for anything else (e.g. a direct file URL from
// the upload flow), which keeps the old <video> path working unchanged.
function getYouTubeInfo(url: string): { embedUrl: string; thumbnailUrl: string } | null {
  let videoId: string | null = null;
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./, "");
    if (host === "youtu.be") {
      videoId = parsed.pathname.slice(1);
    } else if (host === "youtube.com" || host === "m.youtube.com") {
      if (parsed.pathname === "/watch") {
        videoId = parsed.searchParams.get("v");
      } else if (parsed.pathname.startsWith("/embed/")) {
        videoId = parsed.pathname.split("/embed/")[1];
      } else if (parsed.pathname.startsWith("/shorts/")) {
        videoId = parsed.pathname.split("/shorts/")[1];
      }
    }
  } catch {
    return null;
  }
  videoId = videoId?.split(/[/?&]/)[0] || null;
  if (!videoId) return null;
  // YouTube's embed ToS requires keeping some branding during playback —
  // there is no official way to remove it completely. These are the
  // documented player parameters that minimize it as much as YouTube allows:
  // modestbranding hides the big YouTube logo from the control bar, rel=0
  // limits end-screen suggestions to the same channel, iv_load_policy=3
  // hides video annotations/cards.
  const params = new URLSearchParams({
    modestbranding: "1",
    rel: "0",
    iv_load_policy: "3",
  });
  return {
    embedUrl: `https://www.youtube.com/embed/${videoId}?${params.toString()}`,
    thumbnailUrl: `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`,
  };
}

// Shows a lesson's quiz (if the instructor has configured one) with a link
// into the quiz-taking flow. Pulled out as its own component so it can call
// useQuery for just this lesson's quiz without breaking the rules of hooks
// in the parent (which renders one lesson panel at a time, conditionally).
function QuizLessonPanel({ lessonId }: { lessonId: number }) {
  const {
    data: quiz,
    isLoading,
    isError,
  } = useQuery({
    queryKey: ["lesson-quiz", lessonId],
    queryFn: () => getQuiz(lessonId),
    retry: false,
  });

  if (isLoading) {
    return <Skeleton active paragraph={{ rows: 2 }} />;
  }

  if (isError || !quiz) {
    return (
      <Empty
        image={Empty.PRESENTED_IMAGE_SIMPLE}
        description="Giảng viên chưa thêm bài kiểm tra cho bài học này."
      />
    );
  }

  return (
    <Space direction="vertical">
      <Typography.Text>
        Bài kiểm tra: <Typography.Text strong>{quiz.title}</Typography.Text>
      </Typography.Text>
      <Typography.Text type="secondary">
        {quiz.questions.length} câu hỏi
        {quiz.passScore !== null ? ` · Điểm đạt: ${quiz.passScore}/100` : ""}
        {quiz.timeLimitMinutes !== null ? ` · Thời gian: ${quiz.timeLimitMinutes} phút` : ""}
      </Typography.Text>
      <Link to={`/learning/quizzes/${quiz.id}?lessonId=${lessonId}`}>
        <Button type="primary">Vào làm bài</Button>
      </Link>
    </Space>
  );
}

// How often (ms) to report video watch progress to the backend while playing.
// timeupdate fires several times/sec, so this must be throttled.
const PROGRESS_REPORT_INTERVAL_MS = 5000;

function formatDuration(seconds: number | null): string | null {
  if (seconds === null) return null;
  const mm = Math.floor(seconds / 60);
  const ss = seconds % 60;
  return `${mm}:${ss.toString().padStart(2, "0")}`;
}

// Same idea as formatDuration but for section/course totals, which can run
// past an hour (matches the "01:15:39" style F8 shows next to a chapter).
function formatDurationLong(totalSeconds: number): string {
  const hh = Math.floor(totalSeconds / 3600);
  const mm = Math.floor((totalSeconds % 3600) / 60);
  const ss = totalSeconds % 60;
  if (hh > 0) {
    return `${hh}:${mm.toString().padStart(2, "0")}:${ss.toString().padStart(2, "0")}`;
  }
  return `${mm}:${ss.toString().padStart(2, "0")}`;
}

function LessonStatusIcon({
  status,
  locked,
}: {
  status: LessonProgressStatus;
  locked: boolean;
}) {
  if (locked) {
    return <LockOutlined style={{ color: "#bfbfbf" }} />;
  }
  if (status === "COMPLETED") {
    return <CheckCircleFilled style={{ color: "#16A34A" }} />;
  }
  if (status === "IN_PROGRESS") {
    return <ClockCircleOutlined style={{ color: BRAND.primary }} />;
  }
  return (
    <span
      style={{
        display: "inline-block",
        width: 12,
        height: 12,
        borderRadius: "50%",
        border: "2px solid #d9d9d9",
        flexShrink: 0,
      }}
    />
  );
}

const SIDEBAR_WIDTH = 340;

export default function CourseLearnPage() {
  const { courseId: courseIdParam } = useParams<{ courseId: string }>();
  const courseId = courseIdParam ? Number(courseIdParam) : undefined;
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [selectedLessonId, setSelectedLessonId] = useState<number | null>(null);
  // Below md (768px) the fixed-height "theater" layout (video filling the
  // viewport height beside a 340px sidebar) doesn't work — there isn't
  // enough width for both. Stack video-on-top/sidebar-below instead and let
  // the page scroll normally, like a regular mobile web page.
  const screens = Grid.useBreakpoint();
  const isMobile = !screens.md;

  const {
    data: progress,
    isLoading: isLoadingProgress,
    isError: isProgressError,
    error: progressError,
  } = useQuery({
    queryKey: ["course-progress", courseId],
    queryFn: () => getCourseProgress(courseId!),
    enabled: courseId !== undefined,
  });

  const { data: sections } = useQuery({
    queryKey: ["sections", courseId],
    queryFn: () => getSections(courseId!),
    enabled: courseId !== undefined,
  });

  // Default to the first lesson once progress data has loaded.
  useEffect(() => {
    if (progress && selectedLessonId === null) {
      const firstLesson = progress.sections.flatMap((s) => s.lessons)[0];
      if (firstLesson) {
        setSelectedLessonId(firstLesson.lessonId);
      }
    }
  }, [progress, selectedLessonId]);

  const contentUrlByLessonId = useMemo(() => {
    const map = new Map<number, string | null>();
    (sections ?? []).forEach((section) => {
      section.lessons.forEach((lesson) => {
        map.set(lesson.id, lesson.contentUrl);
      });
    });
    return map;
  }, [sections]);

  // Flattened in section/order-index order so "bài trước/bài tiếp theo" can
  // step through the whole course regardless of which chapter a lesson is in.
  const flatLessons = useMemo(
    () => (progress ? progress.sections.flatMap((s) => s.lessons) : []),
    [progress]
  );
  const currentIndex = flatLessons.findIndex((l) => l.lessonId === selectedLessonId);
  const previousLesson = currentIndex > 0 ? flatLessons[currentIndex - 1] : null;
  const nextLesson =
    currentIndex >= 0 && currentIndex < flatLessons.length - 1 ? flatLessons[currentIndex + 1] : null;
  const completedCount = flatLessons.filter((l) => l.status === "COMPLETED").length;

  const selectedLessonProgress: LessonProgressResponse | undefined = useMemo(() => {
    if (!progress || selectedLessonId === null) return undefined;
    for (const section of progress.sections) {
      const lesson = section.lessons.find((l) => l.lessonId === selectedLessonId);
      if (lesson) return lesson;
    }
    return undefined;
  }, [progress, selectedLessonId]);

  const selectedContentUrl =
    selectedLessonId !== null ? contentUrlByLessonId.get(selectedLessonId) ?? null : null;
  const youtubeInfo = useMemo(
    () => (selectedContentUrl ? getYouTubeInfo(selectedContentUrl) : null),
    [selectedContentUrl]
  );

  const markCompletedMutation = useMutation({
    mutationFn: (lessonId: number) => updateLessonProgress(lessonId, { markCompleted: true }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["course-progress", courseId] });
      message.success("Đã cập nhật tiến độ bài học");
    },
    onError: (err) => {
      message.error(getErrorMessage(err, "Cập nhật tiến độ thất bại. Vui lòng thử lại."));
    },
  });

  // Best-effort, fire-and-forget progress report (used by the throttled video
  // timeupdate handler, pause handler, and lesson-switch/unmount cleanup).
  // Failures are swallowed since this runs silently in the background.
  function reportWatchedSeconds(lessonId: number, watchedSeconds: number) {
    updateLessonProgress(lessonId, { watchedSeconds })
      .then(() => {
        queryClient.invalidateQueries({ queryKey: ["course-progress", courseId] });
      })
      .catch(() => {
        /* ignore - background progress ping, not user-facing */
      });
  }

  // Tracks the video's current playback position cheaply (every timeupdate
  // tick, no network call) so it's available for the pause/unmount handlers
  // without touching a possibly-already-swapped <video> DOM node.
  const currentTimeRef = useRef(0);
  const lastSentAtRef = useRef(0);
  const lastSentSecondsRef = useRef(-1);

  // Reset throttle state per lesson, and flush the last known watch position
  // for the lesson being left when switching lessons or unmounting.
  useEffect(() => {
    currentTimeRef.current = 0;
    lastSentAtRef.current = 0;
    lastSentSecondsRef.current = -1;
    const leavingLessonId = selectedLessonId;
    return () => {
      if (leavingLessonId !== null && currentTimeRef.current > 0) {
        const seconds = Math.floor(currentTimeRef.current);
        if (seconds !== lastSentSecondsRef.current) {
          reportWatchedSeconds(leavingLessonId, seconds);
        }
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedLessonId]);

  function handleTimeUpdate(e: React.SyntheticEvent<HTMLVideoElement>) {
    const t = e.currentTarget.currentTime;
    currentTimeRef.current = t;
    if (selectedLessonId === null) return;
    const now = Date.now();
    if (now - lastSentAtRef.current >= PROGRESS_REPORT_INTERVAL_MS) {
      const seconds = Math.floor(t);
      lastSentAtRef.current = now;
      lastSentSecondsRef.current = seconds;
      reportWatchedSeconds(selectedLessonId, seconds);
    }
  }

  function handlePause() {
    if (selectedLessonId === null) return;
    const seconds = Math.floor(currentTimeRef.current);
    if (seconds !== lastSentSecondsRef.current) {
      lastSentAtRef.current = Date.now();
      lastSentSecondsRef.current = seconds;
      reportWatchedSeconds(selectedLessonId, seconds);
    }
  }

  if (isLoadingProgress) {
    return (
      <div style={{ padding: 24 }}>
        <Skeleton active />
      </div>
    );
  }

  if (isProgressError || !progress) {
    return (
      <div style={{ padding: 24 }}>
        <Alert
          type="error"
          message={getErrorMessage(progressError, "Không thể tải tiến độ khóa học.")}
        />
      </div>
    );
  }

  const isVideoLesson = selectedLessonProgress?.type === "VIDEO";
  const showsVideoPlayer = isVideoLesson && !!selectedContentUrl;

  return (
    <div
      style={{
        height: isMobile ? "auto" : "100vh",
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        overflow: isMobile ? "visible" : "hidden",
      }}
    >
      {/* Top bar — the only chrome this page has; deliberately minimal (this
          route sits outside StorefrontLayout, see router.tsx) */}
      <div
        style={{
          height: 56,
          flexShrink: 0,
          display: "flex",
          alignItems: "center",
          gap: isMobile ? 8 : 14,
          padding: isMobile ? "0 10px" : "0 16px",
          background: BRAND.siderBg,
          color: "#fff",
          zIndex: 2,
          position: isMobile ? "sticky" : "static",
          top: 0,
        }}
      >
        <Button
          type="text"
          icon={<ArrowLeftOutlined style={{ color: "#fff" }} />}
          onClick={() => navigate("/learning")}
        />
        <Typography.Text
          strong
          style={{ color: "#fff", flex: 1, minWidth: 0, fontSize: isMobile ? 13 : 14 }}
          ellipsis={{ tooltip: progress.courseTitle }}
        >
          {progress.courseTitle}
        </Typography.Text>
        <Space size={isMobile ? 6 : 10} style={{ flexShrink: 0 }}>
          <Typography.Text strong style={{ color: "#A5B4FC", fontSize: isMobile ? 13 : 14 }}>
            {progress.progressPercent}%
          </Typography.Text>
          {!isMobile && (
            <Typography.Text style={{ color: "rgba(255,255,255,0.65)" }}>
              · {completedCount}/{flatLessons.length} bài học
            </Typography.Text>
          )}
          {!isMobile && (
            <Tag
              color={progress.enrollmentStatus === "COMPLETED" ? "green" : "blue"}
              style={{ marginInlineEnd: 0 }}
            >
              {ENROLLMENT_STATUS_LABELS[progress.enrollmentStatus] ?? progress.enrollmentStatus}
            </Tag>
          )}
        </Space>
      </div>

      <div
        style={{
          flex: 1,
          display: "flex",
          flexDirection: isMobile ? "column" : "row",
          overflow: isMobile ? "visible" : "hidden",
        }}
      >
        {/* Content column */}
        <div
          style={{
            flex: isMobile ? "none" : 1,
            width: isMobile ? "100%" : undefined,
            minWidth: 0,
            display: "flex",
            flexDirection: "column",
            background: "#000",
          }}
        >
          <div
            style={
              showsVideoPlayer
                ? isMobile
                  ? // Fixed 16:9 box instead of filling the viewport height —
                    // there's no leftover vertical space to fill once the
                    // sidebar has moved below instead of beside the video.
                    { position: "relative", width: "100%", height: 0, paddingTop: "56.25%", background: "#000" }
                  : { position: "relative", flex: 1, overflow: "hidden", background: "#000" }
                : {
                    position: "relative",
                    flex: isMobile ? "none" : 1,
                    width: "100%",
                    overflow: isMobile ? "visible" : "auto",
                    background: "#fff",
                    display: "flex",
                    justifyContent: "center",
                  }
            }
          >
            {!selectedLessonProgress ? (
              <Empty description="Chọn một bài học để bắt đầu" style={{ margin: "auto" }} />
            ) : selectedLessonProgress.type === "QUIZ" ? (
              <div style={{ padding: 32, maxWidth: 640, width: "100%" }}>
                <Typography.Title level={5}>{selectedLessonProgress.title}</Typography.Title>
                <QuizLessonPanel lessonId={selectedLessonProgress.lessonId} />
              </div>
            ) : !selectedContentUrl ? (
              <div style={{ padding: 32, maxWidth: 640, width: "100%" }}>
                <Typography.Title level={5}>{selectedLessonProgress.title}</Typography.Title>
                <Alert type="warning" showIcon message="Nội dung bài học hiện chưa khả dụng." />
              </div>
            ) : selectedLessonProgress.type === "VIDEO" ? (
              youtubeInfo ? (
                <YouTubeEmbed
                  key={selectedLessonProgress.lessonId}
                  embedUrl={youtubeInfo.embedUrl}
                  thumbnailUrl={youtubeInfo.thumbnailUrl}
                  title={selectedLessonProgress.title}
                />
              ) : (
                <video
                  key={selectedLessonProgress.lessonId}
                  controls
                  src={selectedContentUrl}
                  style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}
                  onTimeUpdate={handleTimeUpdate}
                  onPause={handlePause}
                />
              )
            ) : (
              <div style={{ padding: 32, maxWidth: 640, width: "100%" }}>
                <Typography.Title level={5}>{selectedLessonProgress.title}</Typography.Title>
                <Space direction="vertical">
                  <Button type="primary" href={selectedContentUrl} target="_blank" rel="noreferrer">
                    Mở tài liệu
                  </Button>
                </Space>
              </div>
            )}
          </div>

          {/* Bottom bar — lesson title/status action + prev/next navigation */}
          {selectedLessonProgress && (
            <div
              style={{
                flexShrink: 0,
                background: "#fff",
                borderTop: "1px solid #EEF0F6",
                padding: isMobile ? "10px 12px" : "10px 16px",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 12,
                flexWrap: "wrap",
              }}
            >
              <Space>
                <Button
                  icon={<LeftOutlined />}
                  disabled={!previousLesson}
                  onClick={() => previousLesson && setSelectedLessonId(previousLesson.lessonId)}
                >
                  Bài trước
                </Button>
                <Button
                  type="primary"
                  iconPosition="end"
                  icon={<RightOutlined />}
                  disabled={!nextLesson}
                  onClick={() => nextLesson && setSelectedLessonId(nextLesson.lessonId)}
                >
                  Bài tiếp theo
                </Button>
              </Space>

              {(selectedLessonProgress.type === "VIDEO" || selectedLessonProgress.type === "DOCUMENT") &&
                selectedContentUrl && (
                  <Space>
                    <Button
                      type={selectedLessonProgress.status === "COMPLETED" ? "default" : "primary"}
                      ghost={selectedLessonProgress.status !== "COMPLETED"}
                      loading={markCompletedMutation.isPending}
                      disabled={selectedLessonProgress.status === "COMPLETED"}
                      onClick={() => markCompletedMutation.mutate(selectedLessonProgress.lessonId)}
                    >
                      {selectedLessonProgress.status === "COMPLETED" ? "Đã hoàn thành" : "Đánh dấu đã hoàn thành"}
                    </Button>
                  </Space>
                )}
            </div>
          )}
        </div>

        {/* Course content sidebar — full width below the video on mobile
            instead of a fixed side column, with a capped height (its own
            scroll) so a long course doesn't turn the page into an endless
            scroll of lesson rows. */}
        <div
          style={
            isMobile
              ? {
                  width: "100%",
                  display: "flex",
                  flexDirection: "column",
                  background: "#fff",
                  borderTop: "1px solid #EEF0F6",
                }
              : {
                  width: SIDEBAR_WIDTH,
                  flexShrink: 0,
                  display: "flex",
                  flexDirection: "column",
                  background: "#fff",
                  borderLeft: "1px solid #EEF0F6",
                  overflow: "hidden",
                }
          }
        >
          <div style={{ padding: "14px 16px", borderBottom: "1px solid #EEF0F6", flexShrink: 0 }}>
            <Typography.Text strong>Nội dung khóa học</Typography.Text>
          </div>
          <div style={{ flex: isMobile ? "none" : 1, maxHeight: isMobile ? "70vh" : undefined, overflowY: "auto" }}>
            {progress.sections.length === 0 ? (
              <Typography.Text type="secondary" style={{ padding: 16, display: "block" }}>
                Chưa có nội dung.
              </Typography.Text>
            ) : (
              <Collapse
                ghost
                defaultActiveKey={progress.sections.map((s) => s.sectionId)}
                expandIcon={({ isActive }) => (
                  <DownOutlined rotate={isActive ? 180 : 0} style={{ fontSize: 11 }} />
                )}
                items={progress.sections.map((section) => {
                  const sectionCompleted = section.lessons.filter((l) => l.status === "COMPLETED").length;
                  const sectionDuration = section.lessons.reduce(
                    (sum, l) => sum + (l.durationSeconds ?? 0),
                    0
                  );
                  return {
                    key: section.sectionId,
                    label: (
                      <Space direction="vertical" size={0}>
                        <Typography.Text strong style={{ fontSize: 13 }}>
                          {section.sectionTitle}
                        </Typography.Text>
                        <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                          {sectionCompleted}/{section.lessons.length}
                          {sectionDuration > 0 ? ` | ${formatDurationLong(sectionDuration)}` : ""}
                        </Typography.Text>
                      </Space>
                    ),
                    children: (
                      <div>
                        {section.lessons.length === 0 ? (
                          <Typography.Text type="secondary">Chưa có bài học.</Typography.Text>
                        ) : (
                          section.lessons.map((lesson) => {
                            const hasContent = !!contentUrlByLessonId.get(lesson.lessonId);
                            const isSelected = lesson.lessonId === selectedLessonId;
                            return (
                              <div
                                key={lesson.lessonId}
                                onClick={() => setSelectedLessonId(lesson.lessonId)}
                                style={{
                                  display: "flex",
                                  alignItems: "center",
                                  gap: 10,
                                  padding: "9px 16px",
                                  cursor: "pointer",
                                  borderLeft: isSelected ? `3px solid ${BRAND.primary}` : "3px solid transparent",
                                  background: isSelected ? "#EEF0FE" : "transparent",
                                }}
                              >
                                <LessonStatusIcon status={lesson.status} locked={!hasContent} />
                                <Typography.Text
                                  style={{ flex: 1, minWidth: 0, fontSize: 13 }}
                                  strong={isSelected}
                                  ellipsis={{ tooltip: lesson.title }}
                                >
                                  {lesson.title}
                                </Typography.Text>
                                {formatDuration(lesson.durationSeconds) && (
                                  <Typography.Text type="secondary" style={{ fontSize: 12, flexShrink: 0 }}>
                                    {formatDuration(lesson.durationSeconds)}
                                  </Typography.Text>
                                )}
                              </div>
                            );
                          })
                        )}
                      </div>
                    ),
                  };
                })}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
