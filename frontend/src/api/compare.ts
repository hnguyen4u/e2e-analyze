import { postJson } from "./client";
import type { CompareRequest, CompareResponse } from "./types";

export function runCompare(req: CompareRequest): Promise<CompareResponse> {
  return postJson<CompareResponse>("/api/compare", req);
}
