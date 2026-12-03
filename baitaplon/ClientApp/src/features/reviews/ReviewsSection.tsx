import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Alert,
  Avatar,
  Button,
  Card,
  Divider,
  Empty,
  Input,
  List,
  Pagination,
  Popconfirm,
  Rate,
  Skeleton,
  Space,
  Typography,
  message,
} from "antd";
import { useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import { BRAND } from "../../theme";
import { useAuthStore } from "../../store/authStore";
import { getErrorMessage } from "../../utils/error";
import { createReview, deleteReview, getMyReview, getReviews, updateReview } from "./reviewsApi";

const PAGE_SIZE = 5;

const reviewSchema = z.object({
  rating: z
    .number()
    .min(1, "Vui lòng chọn số sao đánh giá")
    .max(5, "Số sao đánh giá tối đa là 5"),
  comment: z.string().optional(),
});

type ReviewForm = z.infer<typeof reviewSchema>;

const emptyValues: ReviewForm = { rating: 0, comment: "" };

interface ReviewsSectionProps {
  courseId: number;
}

export default function ReviewsSection({ courseId }: ReviewsSectionProps) {
  const user = useAuthStore((s) => s.user);
  const isStudent = !!user?.roles.includes("STUDENT");
  const queryClient = useQueryClient();
  const [pageNumber, setPageNumber] = useState(1);
  const [isEditing, setIsEditing] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const {
    data: reviewsPage,
    isLoading: isLoadingReviews,
    isError: isReviewsError,
  } = useQuery({
    queryKey: ["reviews", courseId, pageNumber],
    queryFn: () => getReviews(courseId, { pageNumber, pageSize: PAGE_SIZE }),
  });

  const { data: myReview, isLoading: isLoadingMyReview } = useQuery({
    queryKey: ["myReview", courseId],
    queryFn: () => getMyReview(courseId),
    enabled: isStudent,
  });

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ReviewForm>({
    resolver: zodResolver(reviewSchema),
    defaultValues: emptyValues,
  });

  useEffect(() => {
    reset(myReview ? { rating: myReview.rating, comment: myReview.comment ?? "" } : emptyValues);
  }, [myReview, reset]);

  const invalidateAfterChange = () => {
    queryClient.invalidateQueries({ queryKey: ["reviews", courseId] });
    queryClient.invalidateQueries({ queryKey: ["myReview", courseId] });
    queryClient.invalidateQueries({ queryKey: ["course", courseId] });
  };

  const createMutation = useMutation({
    mutationFn: (values: ReviewForm) =>
      createReview(courseId, { rating: values.rating, comment: values.comment || undefined }),
    onSuccess: () => {
      message.success("Đã gửi đánh giá của bạn");
      setFormError(null);
      invalidateAfterChange();
    },
    onError: (error) => {
      setFormError(getErrorMessage(error, "Gửi đánh giá thất bại. Vui lòng thử lại."));
    },
  });

  const updateMutation = useMutation({
    mutationFn: (values: ReviewForm) =>
      updateReview(myReview!.id, { rating: values.rating, comment: values.comment || undefined }),
    onSuccess: () => {
      message.success("Đã cập nhật đánh giá");
      setFormError(null);
      setIsEditing(false);
      invalidateAfterChange();
    },
    onError: (error) => {
      setFormError(getErrorMessage(error, "Cập nhật đánh giá thất bại. Vui lòng thử lại."));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () => deleteReview(myReview!.id),
    onSuccess: () => {
      message.success("Đã xóa đánh giá");
      invalidateAfterChange();
    },
    onError: (error) => {
      message.error(getErrorMessage(error, "Xóa đánh giá thất bại. Vui lòng thử lại."));
    },
  });

  const onSubmit = (values: ReviewForm) => {
    if (myReview) {
      updateMutation.mutate(values);
    } else {
      createMutation.mutate(values);
    }
  };

  const showForm = isStudent && !isLoadingMyReview && (myReview === null || isEditing);

  return (
    <Card style={{ marginTop: 16 }}>
      <Typography.Title level={4}>Đánh giá khóa học</Typography.Title>

      {isStudent && !isLoadingMyReview && myReview && !isEditing && (
        <Card type="inner" style={{ marginBottom: 16 }}>
          <Space direction="vertical" style={{ width: "100%" }}>
            <Typography.Text type="secondary">Đánh giá của bạn</Typography.Text>
            <Rate disabled value={myReview.rating} />
            {myReview.comment && <Typography.Paragraph>{myReview.comment}</Typography.Paragraph>}
            <Space>
              <Button size="small" onClick={() => setIsEditing(true)}>
                Sửa
              </Button>
              <Popconfirm
                title="Xóa đánh giá này?"
                okText="Xóa"
                cancelText="Hủy"
                onConfirm={() => deleteMutation.mutate()}
              >
                <Button size="small" danger loading={deleteMutation.isPending}>
                  Xóa
                </Button>
              </Popconfirm>
            </Space>
          </Space>
        </Card>
      )}

      {showForm && (
        <Card type="inner" style={{ marginBottom: 16 }}>
          <Typography.Text strong>
            {myReview ? "Sửa đánh giá của bạn" : "Viết đánh giá"}
          </Typography.Text>

          {formError && (
            <Alert
              type="error"
              message={formError}
              closable
              onClose={() => setFormError(null)}
              style={{ margin: "12px 0" }}
            />
          )}

          <div style={{ marginTop: 12 }}>
            <Controller
              name="rating"
              control={control}
              render={({ field }) => <Rate value={field.value} onChange={field.onChange} />}
            />
            {errors.rating && (
              <div style={{ color: "#ff4d4f", fontSize: 13, marginTop: 4 }}>
                {errors.rating.message}
              </div>
            )}
          </div>

          <div style={{ marginTop: 12 }}>
            <Controller
              name="comment"
              control={control}
              render={({ field }) => (
                <Input.TextArea
                  {...field}
                  rows={3}
                  placeholder="Nhận xét của bạn về khóa học (không bắt buộc)"
                />
              )}
            />
          </div>

          <Space style={{ marginTop: 12 }}>
            <Button
              type="primary"
              loading={createMutation.isPending || updateMutation.isPending}
              onClick={handleSubmit(onSubmit)}
            >
              {myReview ? "Cập nhật" : "Gửi đánh giá"}
            </Button>
            {isEditing && (
              <Button
                onClick={() => {
                  setIsEditing(false);
                  setFormError(null);
                  reset(
                    myReview
                      ? { rating: myReview.rating, comment: myReview.comment ?? "" }
                      : emptyValues
                  );
                }}
              >
                Hủy
              </Button>
            )}
          </Space>
        </Card>
      )}

      <Divider />

      {isReviewsError && (
        <Alert
          type="error"
          message="Không thể tải danh sách đánh giá."
          style={{ marginBottom: 16 }}
        />
      )}

      {isLoadingReviews ? (
        <Skeleton active />
      ) : (reviewsPage?.content.length ?? 0) === 0 ? (
        <Empty description="Chưa có đánh giá nào" />
      ) : (
        <List
          itemLayout="vertical"
          dataSource={reviewsPage!.content}
          renderItem={(review) => (
            <List.Item key={review.id}>
              <Space align="start" style={{ width: "100%" }}>
                <Avatar style={{ background: BRAND.primary, flexShrink: 0 }}>
                  {review.studentName.charAt(0).toUpperCase()}
                </Avatar>
                <Space direction="vertical" size={4} style={{ width: "100%" }}>
                  <Space>
                    <Typography.Text strong>{review.studentName}</Typography.Text>
                    <Rate disabled value={review.rating} style={{ fontSize: 14 }} />
                  </Space>
                  {review.comment && (
                    <Typography.Paragraph style={{ marginBottom: 0 }}>
                      {review.comment}
                    </Typography.Paragraph>
                  )}
                  <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                    {new Date(review.createDate).toLocaleString("vi-VN")}
                  </Typography.Text>
                </Space>
              </Space>
            </List.Item>
          )}
        />
      )}

      {reviewsPage && reviewsPage.totalElements > PAGE_SIZE && (
        <div style={{ marginTop: 16, textAlign: "right" }}>
          <Pagination
            current={pageNumber}
            pageSize={PAGE_SIZE}
            total={reviewsPage.totalElements}
            showSizeChanger={false}
            onChange={setPageNumber}
          />
        </div>
      )}
    </Card>
  );
}
