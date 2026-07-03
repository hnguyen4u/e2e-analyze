import { postFile } from "./client";
import type { UploadResponse } from "./types";

export function uploadCsv(file: File): Promise<UploadResponse> {
  return postFile<UploadResponse>("/api/upload", file);
}
