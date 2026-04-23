import json
import logging
import subprocess
from pathlib import Path

from fastapi import APIRouter, HTTPException
from fastapi.responses import FileResponse

from release_studio.resolver import resolve_runs, RUNS_ROOT, _load_frames

router = APIRouter()
log = logging.getLogger("runs")


@router.get("/runs")
def get_runs(runs_root: str = "") -> dict:
    root = Path(runs_root) if runs_root else None
    valid, skipped = resolve_runs(runs_root=root) if root else resolve_runs()
    return {
        "runs": [
            {
                "run_id": r.run_id,
                "display_name": r.display_name,
                "image_count": r.image_count,
                "annotation_present": r.annotation_present,
                "has_session_json": r.has_session_json,
                "frame_index_path": r.frame_index_path,
                "run_path": str(RUNS_ROOT / r.run_id),
            }
            for r in valid
        ],
        "skipped": [{"run_id": s.run_id, "reason": s.reason} for s in skipped],
        "total_valid": len(valid),
        "total_skipped": len(skipped),
    }


@router.post("/runs/{run_id}/open")
def open_run_folder(run_id: str) -> dict:
    path = RUNS_ROOT / run_id
    if not path.exists():
        raise HTTPException(status_code=404, detail=f"Run folder not found: {path}")
    subprocess.Popen(["explorer", str(path)])
    return {"opened": str(path)}


@router.get("/runs/{run_id}/frames")
def get_run_frames(run_id: str) -> list:
    run_path = RUNS_ROOT / run_id
    if not run_path.exists():
        raise HTTPException(status_code=404, detail=f"Run not found: {run_id}")
    frames = _load_frames(run_path)
    if not frames:
        raise HTTPException(status_code=404, detail=f"No frames found for run: {run_id}")
    log.info("frames  run=%-25s  count=%d", run_id, len(frames))
    return frames


@router.get("/runs/{run_id}/annotated_ids")
def get_annotated_ids(run_id: str) -> list:
    """Return list of image IDs (e.g. 'IMG000001') that have a .sam3.json annotation."""
    per_image_dir = RUNS_ROOT / run_id / "internal" / "annotation" / "sam3" / "per_image"
    if not per_image_dir.exists():
        return []
    return sorted(
        f.name.replace(".sam3.json", "")
        for f in per_image_dir.iterdir()
        if f.name.endswith(".sam3.json") and not f.name.startswith("_")
    )


@router.get("/runs/{run_id}/annotation_assets")
def get_annotation_assets(run_id: str) -> dict:
    """Return three separate ID sets: images with SAM annotations, pre-rendered overlays, and crops.
    Each is a separate subset — they do not necessarily overlap 1:1.
    """
    sam_dir = RUNS_ROOT / run_id / "internal" / "annotation" / "sam3"

    def scan_dir(d, suffix, strip):
        if not d.exists():
            return []
        return sorted(f.name.replace(strip, "") for f in d.iterdir() if f.name.endswith(suffix) and not f.name.startswith("_"))

    result = {
        "annotated": scan_dir(sam_dir / "per_image",      ".sam3.json",   ".sam3.json"),
        "overlaid":  scan_dir(sam_dir / "overlays",       ".overlay.jpg", ".overlay.jpg"),
        "cropped":   scan_dir(sam_dir / "cropped_images", ".jpg",         ".jpg"),
    }
    log.info("assets  run=%-25s  annotated=%d  overlaid=%d  cropped=%d",
             run_id, len(result["annotated"]), len(result["overlaid"]), len(result["cropped"]))
    return result


@router.get("/annotations/{run_id}/{image_id}")
def get_annotation(run_id: str, image_id: str):
    """Return the .sam3.json annotation for a single image (polygon mask + crop_roi + scores)."""
    ann_path = RUNS_ROOT / run_id / "internal" / "annotation" / "sam3" / "per_image" / f"{image_id}.sam3.json"
    if not ann_path.exists():
        raise HTTPException(status_code=404, detail=f"Annotation not found for {image_id}")
    return json.loads(ann_path.read_text(encoding="utf-8"))


@router.get("/images/{run_id}/{image_path:path}")
def serve_image(run_id: str, image_path: str):
    """Serve raw images AND overlay/crop images via path routing.

    Routing by prefix in image_path:
      overlays/{image_id}  → internal/annotation/sam3/overlays/{image_id}.overlay.jpg
      crops/{image_id}     → internal/annotation/sam3/cropped_images/{image_id}.jpg
      images/{filename}    → raw/images/{filename}   (default raw path)
    """
    if image_path.startswith("overlays/"):
        image_id = image_path[len("overlays/"):]
        img_path = RUNS_ROOT / run_id / "internal" / "annotation" / "sam3" / "overlays" / f"{image_id}.overlay.jpg"
    elif image_path.startswith("crops/"):
        image_id = image_path[len("crops/"):]
        img_path = RUNS_ROOT / run_id / "internal" / "annotation" / "sam3" / "cropped_images" / f"{image_id}.jpg"
    elif image_path.startswith("setup/"):
        # internal/setup/** — used for object_reference cover images
        img_path = RUNS_ROOT / run_id / "internal" / "setup" / image_path[len("setup/"):]
    else:
        img_path = RUNS_ROOT / run_id / "raw" / image_path

    if not img_path.exists():
        raise HTTPException(status_code=404, detail=f"Image not found: {img_path}")
    return FileResponse(img_path, media_type="image/jpeg")
