"""Pydantic request/response models for the /api endpoints."""

from __future__ import annotations

from pydantic import BaseModel, Field, model_validator


class UploadResponse(BaseModel):
    upload_id: str
    filename: str
    total_rows: int
    total_columns: int
    preview: list[list[str]]
    detected: DetectedRows


class DetectedRows(BaseModel):
    header_row: int
    usl_row: int | None
    lsl_row: int | None
    data_start_row: int


class RowConfig(BaseModel):
    upload_id: str
    header_row: int = Field(ge=0)
    usl_row: int | None = Field(default=None, ge=0)
    lsl_row: int | None = Field(default=None, ge=0)
    data_start_row: int = Field(ge=0)

    @model_validator(mode="after")
    def check_rows(self) -> RowConfig:
        if self.usl_row is None and self.lsl_row is None:
            raise ValueError("Please choose at least one spec row (USL or LSL).")
        return self


class SummaryRow(BaseModel):
    range: str
    risk_level: str
    quantity: int
    action: str
    pkeys: list[str]


class FomDetail(BaseModel):
    name: str
    column: int
    usl: float | None
    lsl: float | None
    n: int
    invalid_count: int
    mean: float | None
    std_overall: float | None
    std_within: float | None
    cpu: float | None
    cpl: float | None
    cpk: float | None
    ppu: float | None
    ppl: float | None
    ppk: float | None
    effective_cpk: float | None
    effective_source: str | None
    risk_level: str | None
    note: str | None
    values_converted_from_text: int
    bin_index: int | None


class CapabilityResponse(BaseModel):
    summary: list[SummaryRow]
    foms: list[FomDetail]
    total_foms: int
    no_spec_pkeys: list[str]
    not_computed_pkeys: list[str]
    data_rows_used: int


class CompareRequest(BaseModel):
    upstream: RowConfig
    downstream: RowConfig


class CompareSummaryRow(BaseModel):
    metric: str
    count: int
    of_total: int
    pkeys: list[str]


class PairRow(BaseModel):
    upstream_name: str
    downstream_name: str
    match_ratio: float
    upstream_usl: float | None
    upstream_lsl: float | None
    downstream_usl: float | None
    downstream_lsl: float | None
    category: str


class CompareResponse(BaseModel):
    summary: list[CompareSummaryRow]
    pairs: list[PairRow]
    upstream_total_foms: int
    downstream_total_foms: int
    paired_count: int
    upstream_unmatched: list[str]
    downstream_unmatched: list[str]
