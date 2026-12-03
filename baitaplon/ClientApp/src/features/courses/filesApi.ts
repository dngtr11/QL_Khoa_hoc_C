import { apiClient } from "../../api/axios";
import type { ResponseData } from "../../api/types";

/**
 * Uploads a file (lesson video/document, etc.) and returns its public URL.
 *
 * The shared `apiClient` sets a default `Content-Type: application/json`
 * header on the instance. For this call we must override it per-request so
 * axios doesn't JSON.stringify the FormData body — but the override has to
 * be `undefined` (not simply omitted, and not a hardcoded
 * "multipart/form-data" string, which would be missing the required
 * boundary parameter). Passing `headers: { "Content-Type": undefined }`
 * clears the inherited default so axios's own FormData handling takes over
 * and lets the browser set the correct `multipart/form-data; boundary=...`
 * header itself. This was verified against axios's actual header-merging
 * logic (see report) since the live backend/MinIO isn't reachable here.
 */
export async function uploadFile(file: File, folder = "lessons"): Promise<string> {
  const formData = new FormData();
  formData.append("file", file);

  const { data } = await apiClient.post<ResponseData<{ url: string }>>(
    "/files/upload",
    formData,
    {
      params: { folder },
      headers: { "Content-Type": undefined },
    }
  );
  return data.data.url;
}
