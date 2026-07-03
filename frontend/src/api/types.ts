// Mirrors app/schemas.py — update both together.

export interface DetectedRows {
  header_row: number;
  usl_row: number | null;
  lsl_row: number | null;
  data_start_row: number;
}

export interface UploadResponse {
  upload_id: string;
  filename: string;
  total_rows: number;
  total_columns: number;
  preview: string[][];
  detected: DetectedRows;
}

export interface RowConfigPayload {
  upload_id: string;
  header_row: number;
  usl_row: number | null;
  lsl_row: number | null;
  data_start_row: number;
}

export interface SummaryRow {
  range: string;
  risk_level: string;
  quantity: number;
  action: string;
  pkeys: string[];
}

export interface FomDetail {
  name: string;
  column: number;
  usl: number | null;
  lsl: number | null;
  n: number;
  invalid_count: number;
  mean: number | null;
  std_overall: number | null;
  std_within: number | null;
  cpu: number | null;
  cpl: number | null;
  cpk: number | null;
  ppu: number | null;
  ppl: number | null;
  ppk: number | null;
  effective_cpk: number | null;
  effective_source: string | null;
  risk_level: string | null;
  note: string | null;
  values_converted_from_text: number;
  bin_index: number | null;
}

export interface CapabilityResponse {
  summary: SummaryRow[];
  foms: FomDetail[];
  total_foms: number;
  no_spec_pkeys: string[];
  not_computed_pkeys: string[];
  data_rows_used: number;
}

export interface CompareRequest {
  upstream: RowConfigPayload;
  downstream: RowConfigPayload;
}

export interface CompareSummaryRow {
  metric: string;
  count: number;
  of_total: number;
  pkeys: string[];
}

export interface PairRow {
  upstream_name: string;
  downstream_name: string;
  match_ratio: number;
  upstream_usl: number | null;
  upstream_lsl: number | null;
  downstream_usl: number | null;
  downstream_lsl: number | null;
  category: string;
}

export interface CompareResponse {
  summary: CompareSummaryRow[];
  pairs: PairRow[];
  upstream_total_foms: number;
  downstream_total_foms: number;
  paired_count: number;
  upstream_unmatched: string[];
  downstream_unmatched: string[];
}
