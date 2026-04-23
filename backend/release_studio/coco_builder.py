"""
Convert per-image SAM3 JSON annotations to a single COCO instances JSON.

SAM3 per-image format (internal convention):
  {
    "frame_id": "IMG000001",
    "image_width": 2241,
    "image_height": 1366,
    "annotations": [
      {
        "id": 1,
        "category": "raspberry_pi_mini_pc",
        "category_label": "Raspberry Pi Mini PC",  // optional
        "score": 0.97,
        "polygon": [[x1,y1], [x2,y2], ...],   // absolute pixel coords
        "bbox": [x, y, w, h],                  // optional — derived if missing
        "area": 12345                          // optional — derived if missing
      }
    ],
    "crop_roi": [x, y, w, h]   // optional
  }

Output: COCO instances JSON (instances_{split}.json)
  https://cocodataset.org/#format-data
"""
import json
import logging
from pathlib import Path
from typing import Any

log = logging.getLogger(__name__)


def _polygon_to_flat(polygon: list) -> list[float]:
    """Convert [[x,y], ...] or [x,y,x,y,...] to flat COCO segmentation list."""
    if not polygon:
        return []
    if isinstance(polygon[0], (list, tuple)):
        return [coord for pt in polygon for coord in pt]
    return [float(c) for c in polygon]


def _bbox_from_polygon(polygon: list) -> list[float]:
    """Derive [x, y, w, h] bounding box from a polygon."""
    flat = _polygon_to_flat(polygon)
    if len(flat) < 4:
        return [0.0, 0.0, 0.0, 0.0]
    xs = flat[0::2]
    ys = flat[1::2]
    x_min, x_max = min(xs), max(xs)
    y_min, y_max = min(ys), max(ys)
    return [x_min, y_min, x_max - x_min, y_max - y_min]


def _area_from_bbox(bbox: list[float]) -> float:
    if len(bbox) < 4:
        return 0.0
    return float(bbox[2] * bbox[3])


def build_coco_json(
    split_frames: list[dict],
    run_path: Path,
    categories: list[dict],
    split_name: str,
) -> dict:
    """
    Build a COCO instances dict for the given split.

    split_frames: list of frame dicts from the frame index (each has frame_id, image_rel_path, etc.)
    run_path: Path to the run directory
    categories: list of {id: str, label: str, count: int} from cfg.classes
    split_name: "train" / "val" / "test" (used only for logging)

    Returns a COCO-compatible dict ready for json.dumps().
    """
    # Build category lookup: str id → int index
    cat_list = []
    cat_id_map: dict[str, int] = {}
    for i, c in enumerate(categories, start=1):
        cid = c.get("id", str(i))
        label = c.get("label", cid)
        cat_list.append({"id": i, "name": cid, "supercategory": label})
        cat_id_map[cid] = i

    coco_images = []
    coco_annotations = []
    ann_id = 1
    loaded = 0
    skipped = 0

    for img_idx, frame in enumerate(split_frames, start=1):
        frame_id = frame.get("frame_id", "")
        img_rel = frame.get("image_rel_path", "")
        filename = Path(img_rel).name if img_rel else frame_id

        # Parse resolution from frame metadata
        w, h = 0, 0
        res_str = frame.get("camera_resolution", "")
        if res_str and "×" in res_str:
            try:
                parts = res_str.split("×")
                w, h = int(parts[0]), int(parts[1])
            except ValueError:
                pass

        coco_images.append({
            "id": img_idx,
            "file_name": filename,
            "frame_id": frame_id,
            "width": w,
            "height": h,
        })

        # Load per-image SAM3 annotation
        sam3_path = (
            run_path
            / "internal" / "annotation" / "sam3" / "per_image"
            / f"{frame_id}.sam3.json"
        )
        if not sam3_path.exists():
            skipped += 1
            continue

        try:
            sam3: dict[str, Any] = json.loads(sam3_path.read_text(encoding="utf-8"))
        except (json.JSONDecodeError, OSError) as exc:
            log.warning("coco_builder: cannot read %s — %s", sam3_path, exc)
            skipped += 1
            continue

        # Use width/height from SAM3 if not in frame index
        if not w:
            w = sam3.get("image_width", 0)
            h = sam3.get("image_height", 0)
            coco_images[-1]["width"] = w
            coco_images[-1]["height"] = h

        anns = sam3.get("annotations") or sam3.get("masks") or []
        if not anns:
            # Try a flat structure: sam3 itself might be a single annotation or list
            if isinstance(sam3, list):
                anns = sam3
            else:
                skipped += 1
                continue

        for ann in anns:
            if not isinstance(ann, dict):
                continue

            category_str = (
                ann.get("category")
                or ann.get("class_id")
                or ann.get("label")
                or "unknown"
            )
            # Map to integer category id; create on-the-fly if not in cfg.classes
            if category_str not in cat_id_map:
                new_cid = len(cat_list) + 1
                cat_list.append({
                    "id": new_cid,
                    "name": category_str,
                    "supercategory": ann.get("category_label", category_str),
                })
                cat_id_map[category_str] = new_cid

            cat_int_id = cat_id_map[category_str]

            # Segmentation polygon
            polygon = ann.get("polygon") or ann.get("segmentation") or []
            if isinstance(polygon, list) and polygon and isinstance(polygon[0], list):
                # [[x,y], ...] form  → needs flattening
                flat_seg = [_polygon_to_flat(polygon)]
            elif isinstance(polygon, list) and polygon and isinstance(polygon[0], (int, float)):
                # Already flat [x,y,x,y,...]
                flat_seg = [polygon]
            else:
                flat_seg = []

            # Bounding box
            bbox = ann.get("bbox") or ann.get("bounding_box") or []
            if not bbox and flat_seg:
                bbox = _bbox_from_polygon(flat_seg[0])

            area = ann.get("area")
            if area is None:
                area = _area_from_bbox(bbox) if bbox else 0.0

            coco_annotations.append({
                "id": ann_id,
                "image_id": img_idx,
                "category_id": cat_int_id,
                "segmentation": flat_seg,
                "bbox": [float(v) for v in bbox] if bbox else [],
                "area": float(area),
                "iscrowd": 0,
                "score": ann.get("score", 1.0),
            })
            ann_id += 1

        loaded += 1

    log.info(
        "coco_builder  split=%-5s  images=%d  annotations=%d  loaded=%d  skipped=%d",
        split_name, len(coco_images), len(coco_annotations), loaded, skipped,
    )

    return {
        "info": {
            "description": f"COCO instances — {split_name} split",
            "version": "1.0",
            "contributor": "QBOT Release Studio",
        },
        "licenses": [],
        "categories": cat_list,
        "images": coco_images,
        "annotations": coco_annotations,
    }


def write_coco_json(
    split_frames: list[dict],
    run_path: Path,
    categories: list[dict],
    split_name: str,
    dst_dir: Path,
) -> Path:
    """Build and write instances_{split_name}.json to dst_dir. Returns the written path."""
    coco = build_coco_json(split_frames, run_path, categories, split_name)
    out = dst_dir / f"instances_{split_name}.json"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(coco, indent=2, ensure_ascii=False), encoding="utf-8")
    return out
