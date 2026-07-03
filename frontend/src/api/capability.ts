import { postJson } from "./client";
import type { CapabilityResponse, RowConfigPayload } from "./types";

export function runCapability(cfg: RowConfigPayload): Promise<CapabilityResponse> {
  return postJson<CapabilityResponse>("/api/capability", cfg);
}
