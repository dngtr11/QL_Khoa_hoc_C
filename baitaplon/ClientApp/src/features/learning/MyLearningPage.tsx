import { CheckCircleFilled } from "@ant-design/icons";
import { useQuery } from "@tanstack/react-query";
import { Alert, Button, Card, Col, Empty, Progress, Row, Skeleton, Space, Tag, Typography } from "antd";
import { useNavigate } from "react-router-dom";
import { getErrorMessage } from "../../utils/error";
import { getMyEnrollments } from "./learningApi";
import { ENROLLMENT_STATUS_LABELS, type EnrollmentStatus } from "./types";

const STATUS_COLORS: Record<EnrollmentStatus, string> = {
  ACTIVE: "blue",
  COMPLETED: "green",
  CANCELLED: "default",
};

export default function MyLearningPage() {
  const navigate = useNavigate();

  const {
    data: enrollments,
    isLoading,
    isError,
    error,
  } = useQuery({
    queryKey: ["my-enrollments"],
    queryFn: getMyEnrollments,
  });

  return (
    <div>
      <Typography.Title level={4} style={{ marginBottom: 16 }}>
        Học tập của tôi
      </Typography.Title>

      {isError && (
        <Alert
          type="error"
          message={getErrorMessage(error, "Không thể tải danh sách khóa học đã đăng ký.")}
          style={{ marginBottom: 16 }}
        />
      )}

      {isLoading ? (
        <Skeleton active />
      ) : !enrollments || enrollments.length === 0 ? (
        <Empty description="Bạn chưa đăng ký khóa học nào">
          <Button type="primary" onClick={() => navigate("/courses")}>
            Khám phá khóa học
          </Button>
        </Empty>
      ) : (
        <Row gutter={[16, 16]}>
          {enrollments.map((enrollment) => (
            <Col xs={24} sm={12} md={8} lg={6} key={enrollment.id}>
              <Card
                hoverable
                onClick={() => navigate(`/learning/${enrollment.courseId}`)}
                cover={
                  enrollment.courseThumbnailUrl ? (
                    <img
                      alt={enrollment.courseTitle}
                      src={enrollment.courseThumbnailUrl}
                      style={{ height: 140, objectFit: "cover" }}
                    />
                  ) : undefined
                }
              >
                <Card.Meta
                  title={enrollment.courseTitle}
                  description={
                    <Space direction="vertical" size={8} style={{ width: "100%" }}>
                      <Tag color={STATUS_COLORS[enrollment.status] ?? "default"}>
                        {enrollment.status === "COMPLETED" && (
                          <CheckCircleFilled style={{ marginRight: 4 }} />
                        )}
                        {ENROLLMENT_STATUS_LABELS[enrollment.status] ?? enrollment.status}
                      </Tag>
                      <Progress
                        percent={enrollment.progressPercent ?? 0}
                        size="small"
                        status={enrollment.status === "COMPLETED" ? "success" : "active"}
                      />
                      <Button
                        type="primary"
                        size="small"
                        block
                        onClick={(e) => {
                          e.stopPropagation();
                          navigate(`/learning/${enrollment.courseId}`);
                        }}
                      >
                        {enrollment.status === "COMPLETED"
                          ? "Xem lại"
                          : enrollment.progressPercent
                            ? "Tiếp tục học"
                            : "Vào học"}
                      </Button>
                    </Space>
                  }
                />
              </Card>
            </Col>
          ))}
        </Row>
      )}
    </div>
  );
}
