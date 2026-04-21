"""RS-7: Customer Preview — serve real images from selected runs."""
import json
import base64
import logging
from pathlib import Path
from typing import Literal

from .contracts import RunInfo

RUNS_ROOT = Path(r"C:\dev\GLMCV\runs")

ViewMode = Literal["raw", "resized", "crop", "overlay", "raw+overlay"]

log = logging.getLogger(__name__)


def _load_frames(run_path: Path) -> list[dict]:
    customer = run_path / "customer" / "frames.jsonl"
    fallback = run_path / "raw" / "frames_raw.jsonl"
    src = customer if customer.exists() else (fallback if fallback.exists() else None)
    if not src:
        return []
    frames = []
    for line in src.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if line:
            try:
                frames.append(json.loads(line))
            except json.JSONDecodeError:
                pass
    return frames


def _image_to_base64(img_path: Path) -> str | None:
    if not img_path.exists():
        return None
    return base64.b64encode(img_path.read_bytes()).decode("ascii")


def get_preview_images(
    selected_runs: list[RunInfo],
    sample_size: int = 24,
    view_mode: ViewMode = "raw",
    runs_root: Path = RUNS_ROOT,
) -> list[dict]:
    """
    Return a list of preview image descriptors for the UI grid.

    Each descriptor:
      run_id, frame_id, filename, image_b64 (or None), view_mode,
      has_annotation, status
    """
    has_annotations = any(r.annotation_present for r in selected_runs)

    # Disable overlay modes if no annotations
    if view_mode in ("overlay", "raw+overlay") and not has_annotations:
        view_mode = "raw"

    all_frames: list[tuple[RunInfo, dict]] = []
    for run in selected_runs:
        run_path = runs_root / run.run_id
        frames = _load_frames(run_path)
        for f in frames:
            all_frames.append((run, f))

    # Sample evenly across all frames
    step = max(1, len(all_frames) // sample_size)
    sampled = all_frames[::step][:sample_size]

    results: list[dict] = []
    for run, frame in sampled:
        run_path = runs_root / run.run_id
        img_rel = frame.get("image_rel_path", "")
        img_path = run_path / "raw" / img_rel if img_rel else None

        b64 = _image_to_base64(img_path) if img_path else None

        results.append({
            "run_id": run.run_id,
            "frame_id": frame.get("frame_id", ""),
            "filename": img_path.name if img_path else "",
            "image_b64": b64,
            "view_mode": view_mode,
            "has_annotation": run.annotation_present,
            "status": frame.get("status", "ok"),
            "turntable_step": frame.get("turntable_step_idx"),
            "lighting_preset": frame.get("lighting_preset_id"),  # None in customer index
        })

    return results


def get_preview_modes(selected_runs: list[RunInfo]) -> list[str]:
    """Return available view modes given selected runs."""
    has_annotations = any(r.annotation_present for r in selected_runs)
    modes = ["raw", "resized", "crop"]
    if has_annotations:
        modes += ["overlay", "raw+overlay"]
    return modes
