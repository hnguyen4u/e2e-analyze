"""Thin /api/* handlers. Business logic lives in app/services/."""

from __future__ import annotations

import uuid

from fastapi import APIRouter, HTTPException, UploadFile

from app.schemas import (
    CapabilityResponse,
    CompareRequest,
    CompareResponse,
    DetectedRows,
    RowConfig,
    UploadResponse,
)
from app.services import capability, comparison, parsing

router = APIRouter(prefix="/api")

# Uploaded files parsed and kept in memory for the session (local tool).
_UPLOADS: dict[str, dict] = {}
_MAX_UPLOADS = 20
PREVIEW_ROWS = 40
PREVIEW_COLS = 60


def _get_rows(upload_id: str) -> list[list[str]]:
    entry = _UPLOADS.get(upload_id)
    if entry is None:
        raise HTTPException(
            status_code=404,
            detail="This file is no longer loaded. Please upload it again.",
        )
    return entry["rows"]


def _validate_config(cfg: RowConfig, rows: list[list[str]]) -> None:
    total = len(rows)
    for label, value in (
        ("header row", cfg.header_row),
        ("USL row", cfg.usl_row),
        ("LSL row", cfg.lsl_row),
        ("data starting row", cfg.data_start_row),
    ):
        if value is not None and value >= total:
            raise HTTPException(
                status_code=422,
                detail=f"The {label} is beyond the end of the file ({total} rows).",
            )


@router.post("/upload", response_model=UploadResponse)
async def upload(file: UploadFile) -> UploadResponse:
    raw = await file.read()
    if not raw:
        raise HTTPException(status_code=422, detail="The file is empty. Please choose a CSV file with data.")
    try:
        rows = parsing.parse_csv(raw)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc

    upload_id = uuid.uuid4().hex
    if len(_UPLOADS) >= _MAX_UPLOADS:
        _UPLOADS.pop(next(iter(_UPLOADS)))
    _UPLOADS[upload_id] = {"rows": rows, "filename": file.filename or "file.csv"}

    detected = parsing.detect_rows(rows)
    preview = [r[:PREVIEW_COLS] for r in rows[:PREVIEW_ROWS]]
    return UploadResponse(
        upload_id=upload_id,
        filename=file.filename or "file.csv",
        total_rows=len(rows),
        total_columns=max(len(r) for r in rows),
        preview=preview,
        detected=DetectedRows(**detected),
    )


@router.post("/capability", response_model=CapabilityResponse)
def capability_endpoint(cfg: RowConfig) -> CapabilityResponse:
    rows = _get_rows(cfg.upload_id)
    _validate_config(cfg, rows)
    result = capability.analyze_file(
        rows,
        header_row=cfg.header_row,
        usl_row=cfg.usl_row,
        lsl_row=cfg.lsl_row,
        data_start_row=cfg.data_start_row,
    )
    return CapabilityResponse(**result)


@router.post("/compare", response_model=CompareResponse)
def compare_endpoint(req: CompareRequest) -> CompareResponse:
    up_rows = _get_rows(req.upstream.upload_id)
    down_rows = _get_rows(req.downstream.upload_id)
    _validate_config(req.upstream, up_rows)
    _validate_config(req.downstream, down_rows)

    def cfg_dict(cfg: RowConfig) -> dict:
        return {
            "header_row": cfg.header_row,
            "usl_row": cfg.usl_row,
            "lsl_row": cfg.lsl_row,
            "data_start_row": cfg.data_start_row,
        }

    result = comparison.compare_files(
        up_rows, cfg_dict(req.upstream), down_rows, cfg_dict(req.downstream)
    )
    return CompareResponse(**result)
