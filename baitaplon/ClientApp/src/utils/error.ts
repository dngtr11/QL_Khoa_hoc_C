import axios from "axios";

/**
 * Extracts a user-facing message from an Axios error.
 *
 * Backend error messages (ResponseData.message) are in English — pass
 * `translations` (backend errorCode -> Vietnamese message) to override known
 * ones. Falls back to the raw backend message, then to `fallback`.
 */
export function getErrorMessage(
  error: unknown,
  fallback: string,
  translations?: Record<string, string>
): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data;
    const errorCode = data?.errorCode as string | undefined;
    if (errorCode && translations?.[errorCode]) {
      return translations[errorCode];
    }
    const message = data?.message;
    if (typeof message === "string" && message.length > 0) {
      return message;
    }
  }
  return fallback;
}

/** Backend errorCode -> Vietnamese message for delete failures shared by every page. */
export const DELETE_ERROR_MESSAGES: Record<string, string> = {
  "45": "Dữ liệu liên quan vừa thay đổi. Vui lòng bấm Xóa lại để xem danh sách mới.",
};

/** Backend errorCode -> Vietnamese message when a username/email is already taken. */
export const ACCOUNT_ERROR_MESSAGES: Record<string, string> = {
  "06": "Tên đăng nhập đã được sử dụng.",
  "47": "Email này đã được sử dụng cho tài khoản khác.",
};
