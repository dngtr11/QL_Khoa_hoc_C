import { Alert, Button, Modal, Typography, message } from "antd";
import type { ButtonProps } from "antd";
import { useState, type ReactNode } from "react";
import type { DeleteImpactResponse } from "../api/types";
import { getErrorMessage } from "../utils/error";

interface ConfirmDeleteButtonProps {
  /** e.g. "danh mục", "khóa học" — used in the dialog title. */
  entityLabel: string;
  /** Display name of the record being deleted. */
  name?: string;
  /** Loads the delete preview (GET .../{id}/delete-impact). */
  fetchImpact: () => Promise<DeleteImpactResponse>;
  /**
   * Performs the delete. `confirm` is true when the preview listed related data,
   * so the backend knows the user accepted deleting it too.
   */
  onDelete: (confirm: boolean) => Promise<unknown>;
  /** Extra note shown under the related-data list (e.g. what is kept). */
  note?: ReactNode;
  buttonProps?: ButtonProps;
  children?: ReactNode;
}

/**
 * Delete button that first asks the backend what else the delete would remove and
 * shows it in a confirmation dialog. All deletes are soft deletes on the backend.
 */
export default function ConfirmDeleteButton({
  entityLabel,
  name,
  fetchImpact,
  onDelete,
  note,
  buttonProps,
  children = "Xóa",
}: ConfirmDeleteButtonProps) {
  const [loadingImpact, setLoadingImpact] = useState(false);
  const [impact, setImpact] = useState<DeleteImpactResponse | null>(null);
  const [deleting, setDeleting] = useState(false);

  const open = async () => {
    setLoadingImpact(true);
    try {
      setImpact(await fetchImpact());
    } catch (error) {
      message.error(getErrorMessage(error, "Không thể kiểm tra dữ liệu liên quan. Vui lòng thử lại."));
    } finally {
      setLoadingImpact(false);
    }
  };

  const confirm = async () => {
    if (!impact) return;
    setDeleting(true);
    try {
      await onDelete(impact.hasRelatedData);
      setImpact(null);
    } catch {
      // the caller's mutation already reported the error; keep the dialog open
    } finally {
      setDeleting(false);
    }
  };

  const hasRelated = impact?.hasRelatedData ?? false;

  return (
    <>
      <Button danger {...buttonProps} loading={loadingImpact} onClick={open}>
        {children}
      </Button>
      <Modal
        open={impact !== null}
        title={`Xóa ${entityLabel}${name ? ` "${name}"` : ""}?`}
        okText={hasRelated ? "Xóa tất cả" : "Xóa"}
        cancelText="Hủy"
        okButtonProps={{ danger: true }}
        confirmLoading={deleting}
        onOk={confirm}
        onCancel={() => !deleting && setImpact(null)}
        destroyOnHidden
      >
        {hasRelated ? (
          <>
            <Alert
              type="warning"
              showIcon
              title={`${entityLabel.charAt(0).toUpperCase()}${entityLabel.slice(1)} này đang có dữ liệu liên quan`}
              description="Khi xóa, toàn bộ dữ liệu dưới đây cũng sẽ bị xóa theo."
              style={{ marginBottom: 12 }}
            />
            <div style={{ border: "1px solid #f0f0f0", borderRadius: 8 }}>
              {impact?.items.map((item, index) => (
                <div
                  key={item.key}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    padding: "8px 12px",
                    borderTop: index === 0 ? "none" : "1px solid #f0f0f0",
                  }}
                >
                  <span>{item.label}</span>
                  <Typography.Text strong>{item.count}</Typography.Text>
                </div>
              ))}
            </div>
          </>
        ) : (
          <Typography.Paragraph style={{ marginBottom: 0 }}>
            Không có dữ liệu liên quan. Bạn có chắc muốn xóa?
          </Typography.Paragraph>
        )}
        {note && (
          <Typography.Paragraph type="secondary" style={{ marginTop: 12, marginBottom: 0 }}>
            {note}
          </Typography.Paragraph>
        )}
        <Typography.Paragraph type="secondary" style={{ marginTop: 8, marginBottom: 0, fontSize: 12 }}>
          Dữ liệu được xóa mềm: ẩn khỏi hệ thống nhưng vẫn lưu trong cơ sở dữ liệu.
        </Typography.Paragraph>
      </Modal>
    </>
  );
}
