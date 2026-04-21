import json
import logging
from pathlib import Path
from typing import Optional

from .contracts import RunInfo, SkippedRun

RUNS_ROOT = Path(r"C:\dev\GLMCV\runs")

log = logging.getLogger(__name__)


def _find_frame_index(run: Path) -> Optional[Path]:
    customer = run / "customer" / "frames.jsonl"
    if customer.exists():
        return customer
    fallback = run / "raw" / "frames_raw.jsonl"
    if fallback.exists():
        return fallback
    return None


def _count_images(run: Path) -> int:
    img_dir = run / "raw" / "images"
    if not img_dir.is_dir():
        return 0
    return sum(1 for f in img_dir.iterdir() if f.suffix.lower() in (".jpg", ".jpeg", ".png"))


def _load_session(run: Path) -> Optional[dict]:
    path = run / "raw" / "session.json"
    if not path.exists():
        return None
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except Exception as exc:
        log.warning("Could not parse session.json for %s: %s", run.name, exc)
        return None


def _resolve_display_name(session: Optional[dict]) -> str:
    if session:
        name = session.get("class_name") or session.get("note")
        if name and name.strip():
            return name.strip()
    return ""


def _has_annotations(run: Path) -> bool:
    ann_dir = run / "internal" / "annotation"
    if not ann_dir.is_dir():
        return False
    return any(
        f.suffix == ".json" and not f.name.startswith("_")
        for f in ann_dir.rglob("*.json")
    )


def _load_frames(run: Path) -> list[dict]:
    """Load all frames from the preferred frame index for a run."""
    frame_index = _find_frame_index(run)
    if not frame_index:
        return []
    frames = []
    try:
        for line in frame_index.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if line:
                try:
                    frames.append(json.loads(line))
                except json.JSONDecodeError:
                    continue
    except Exception as exc:
        log.warning("Could not read frame index %s: %s", frame_index, exc)
    return frames


def resolve_runs(runs_root: Path = RUNS_ROOT) -> tuple[list[RunInfo], list[SkippedRun]]:
    valid: list[RunInfo] = []
    skipped: list[SkippedRun] = []

    if not runs_root.is_dir():
        log.error("Runs root not found: %s", runs_root)
        return valid, skipped

    for entry in sorted(runs_root.iterdir()):
        if not entry.is_dir():
            continue

        run_id = entry.name

        frame_index = _find_frame_index(entry)
        if not frame_index:
            reason = "no frame index (old format or setup run)"
            log.warning("Skipping %s: %s", run_id, reason)
            skipped.append(SkippedRun(run_id=run_id, reason=reason))
            continue

        image_count = _count_images(entry)
        if image_count == 0:
            reason = "no images"
            log.warning("Skipping %s: %s", run_id, reason)
            skipped.append(SkippedRun(run_id=run_id, reason=reason))
            continue

        session = _load_session(entry)
        if session is not None and session.get("captures_ok", 1) == 0:
            reason = "captures_ok = 0"
            log.warning("Skipping %s: %s", run_id, reason)
            skipped.append(SkippedRun(run_id=run_id, reason=reason))
            continue

        display_name = _resolve_display_name(session) or run_id

        valid.append(RunInfo(
            run_id=run_id,
            display_name=display_name,
            image_count=image_count,
            annotation_present=_has_annotations(entry),
            has_session_json=session is not None,
            frame_index_path=str(frame_index.relative_to(entry)),
        ))

    return valid, skipped
