"""RS-PKG: Build final release package — folder and/or ZIP."""
import hashlib
import json
import math
import shutil
import zipfile
import logging
import random
from pathlib import Path
from typing import Callable

from .contracts import RunInfo
from .manifest_builder import ReleaseConfig, build_manifest, manifest_to_json
from .readme_builder import build_readme
from .validator import validate_release
from .license_templates import get_license_text
from .coco_builder import build_coco_json

RUNS_ROOT = Path(r"C:\dev\GLMCV\runs")

log = logging.getLogger(__name__)

ProgressCb = Callable[[int, str], None]  # (pct, step_label)

# Files / directories that must never reach a customer package.
_BLOCKED_NAMES = {
    "session_internal.json", "session_raw.json",
    "device_log.txt", "rig_metadata.json",
    "telemetry.json", "capture_log.csv",
}
_BLOCKED_SUFFIXES = {".log", ".tmp", ".bak", ".DS_Store"}
_BLOCKED_DIRS = {"__pycache__", ".git", "_private", "internal_only"}


def _is_safe_file(path: Path) -> bool:
    if path.name in _BLOCKED_NAMES:
        return False
    if path.suffix.lower() in _BLOCKED_SUFFIXES:
        return False
    for part in path.parts:
        if part in _BLOCKED_DIRS:
            return False
    return True


# ── Frame helpers ──────────────────────────────────────────────────────────────

def _frame_index(run_path: Path) -> Path | None:
    customer = run_path / "customer" / "frames.jsonl"
    if customer.exists():
        return customer
    fallback = run_path / "raw" / "frames_raw.jsonl"
    if fallback.exists():
        return fallback
    return None


def _load_frames(run_path: Path) -> list[dict]:
    idx = _frame_index(run_path)
    if not idx:
        return []
    frames = []
    for line in idx.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if line:
            try:
                frames.append(json.loads(line))
            except json.JSONDecodeError:
                pass
    return frames


def _image_id_from_frame(frame: dict) -> str:
    """
    Derive the IMG-prefixed image identifier from a frame dict.

    The frame index stores frame_id as '000001', but annotation / overlay
    files are named 'IMG000001.sam3.json' / 'IMG000001.overlay.jpg'.
    We derive the correct ID from image_rel_path (most reliable).
    """
    img_rel = frame.get("image_rel_path", "")
    if img_rel:
        name = Path(img_rel).name       # e.g. "IMG000001.jpg"
        return name.rsplit(".", 1)[0]   # e.g. "IMG000001"
    # Fallback: prefix frame_id with IMG if needed
    frame_id = frame.get("frame_id", "")
    if frame_id and not frame_id.startswith("IMG"):
        return f"IMG{frame_id.zfill(6)}"
    return frame_id


def _stratified_split(frames: list[dict], splits: dict, seed: int) -> dict[str, list[dict]]:
    rng = random.Random(seed)
    shuffled = frames[:]
    rng.shuffle(shuffled)
    n = len(shuffled)
    n_train = math.floor(n * splits.get("train", 70) / 100)
    n_val = math.floor(n * splits.get("val", 15) / 100)
    return {
        "train": shuffled[:n_train],
        "val": shuffled[n_train: n_train + n_val],
        "test": shuffled[n_train + n_val:],
    }


# ── Image copy / transform helpers ────────────────────────────────────────────

def _copy_image(src: Path, dst_dir: Path, randomize: bool, rng: random.Random | None = None) -> str:
    """Copy raw image. Returns final filename."""
    if randomize and rng:
        stem = format(rng.randint(0, 99_999_999), "08d")
        name = f"{stem}{src.suffix}"
    else:
        name = src.name
    dst_dir.mkdir(parents=True, exist_ok=True)
    shutil.copy2(src, dst_dir / name)
    return name


def _resize_image(
    src: Path,
    dst_dir: Path,
    mode: str,
    value: int,
    randomize: bool,
    rng: random.Random | None = None,
    quality: int = 85,
) -> str:
    """Resize image with PIL and save to dst_dir. Returns filename."""
    from PIL import Image

    img = Image.open(src).convert("RGB")
    w, h = img.size

    if mode == "square":
        img = img.resize((value, value), Image.LANCZOS)
    elif mode == "longest":
        if w >= h:
            new_w, new_h = value, max(1, int(h * value / w))
        else:
            new_w, new_h = max(1, int(w * value / h)), value
        img = img.resize((new_w, new_h), Image.LANCZOS)
    elif mode == "width":
        new_h = max(1, int(h * value / w))
        img = img.resize((value, new_h), Image.LANCZOS)
    elif mode == "height":
        new_w = max(1, int(w * value / h))
        img = img.resize((new_w, value), Image.LANCZOS)
    elif mode == "percent":
        img = img.resize((max(1, int(w * value / 100)), max(1, int(h * value / 100))), Image.LANCZOS)

    if randomize and rng:
        stem = format(rng.randint(0, 99_999_999), "08d")
        name = f"{stem}.jpg"
    else:
        name = src.stem + ".jpg"

    dst_dir.mkdir(parents=True, exist_ok=True)
    img.save(dst_dir / name, "JPEG", quality=quality)
    return name


def _crop_image(
    src: Path,
    sam_path: Path,
    dst_dir: Path,
    randomize: bool,
    rng: random.Random | None = None,
    quality: int = 90,
) -> str | None:
    """Crop image to crop_roi from SAM3 JSON. Returns filename or None if not possible."""
    if not sam_path.exists():
        return None
    try:
        sam = json.loads(sam_path.read_text(encoding="utf-8"))
    except (json.JSONDecodeError, OSError):
        return None

    roi = sam.get("crop_roi")
    if not roi or not roi.get("w") or not roi.get("h"):
        return None

    x, y, w, h = int(roi["x"]), int(roi["y"]), int(roi["w"]), int(roi["h"])

    try:
        from PIL import Image
        img = Image.open(src).convert("RGB")
        img_w, img_h = img.size
        # Clamp to image bounds
        x1, y1 = max(0, x), max(0, y)
        x2, y2 = min(img_w, x + w), min(img_h, y + h)
        if x2 <= x1 or y2 <= y1:
            return None
        cropped = img.crop((x1, y1, x2, y2))
    except Exception as exc:
        log.warning("crop failed for %s: %s", src.name, exc)
        return None

    if randomize and rng:
        stem = format(rng.randint(0, 99_999_999), "08d")
        name = f"{stem}.jpg"
    else:
        name = src.stem + ".jpg"

    dst_dir.mkdir(parents=True, exist_ok=True)
    cropped.save(dst_dir / name, "JPEG", quality=quality)
    return name


# ── Annotation path helpers (use image_id, NOT frame_id) ──────────────────────

def _sam3_path(run_path: Path, image_id: str) -> Path:
    return run_path / "internal" / "annotation" / "sam3" / "per_image" / f"{image_id}.sam3.json"


def _overlay_path(run_path: Path, image_id: str) -> Path:
    return run_path / "internal" / "annotation" / "sam3" / "overlays" / f"{image_id}.overlay.jpg"


def _crop_src_path(run_path: Path, image_id: str) -> Path:
    return run_path / "internal" / "annotation" / "sam3" / "cropped_images" / f"{image_id}.jpg"


# ── Checksum ──────────────────────────────────────────────────────────────────

def _sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def _write_checksums(pkg_dir: Path) -> None:
    lines = []
    for file in sorted(pkg_dir.rglob("*")):
        if file.is_file() and file.name != "checksums.sha256":
            digest = _sha256_file(file)
            rel = file.relative_to(pkg_dir).as_posix()
            lines.append(f"{digest}  {rel}")
    (pkg_dir / "checksums.sha256").write_text("\n".join(lines) + "\n", encoding="utf-8")


# ── Cover image ───────────────────────────────────────────────────────────────

def _find_cover_image(cfg: ReleaseConfig, runs_root: Path) -> Path | None:
    for run in cfg.selected_runs:
        run_path = runs_root / run.run_id
        primary = run_path / "internal" / "setup" / "object_reference" / "object_reference_full.jpg"
        if primary.exists():
            return primary
        setup_dir = run_path / "internal" / "setup" / "object_reference"
        if setup_dir.is_dir():
            for f in sorted(setup_dir.iterdir()):
                if f.suffix.lower() in (".jpg", ".jpeg", ".png"):
                    return f
    return None


# ── Session metadata ──────────────────────────────────────────────────────────

def _copy_session_meta(run_path: Path, meta_dir: Path, anonymize: dict) -> None:
    """Copy a sanitized session.json for one run into meta_dir."""
    session_path = run_path / "raw" / "session.json"
    if not session_path.exists():
        return
    try:
        session = json.loads(session_path.read_text(encoding="utf-8"))
    except (json.JSONDecodeError, OSError) as exc:
        log.warning("session_meta: cannot read %s — %s", session_path, exc)
        return

    # Always remove internal identifiers
    strip_keys = {"session_id", "camera_pose"}
    if anonymize.get("strip_rig_ids"):
        strip_keys.add("camera_id")
    if anonymize.get("strip_timestamps"):
        strip_keys.update({"created_at", "started_at", "ended_at"})

    sanitized = {k: v for k, v in session.items() if k not in strip_keys}

    meta_dir.mkdir(parents=True, exist_ok=True)
    out = meta_dir / f"session_{run_path.name}.json"
    out.write_text(json.dumps(sanitized, indent=2, ensure_ascii=False), encoding="utf-8")
    log.info("session_meta  run=%s  stripped=%s", run_path.name, sorted(strip_keys & set(session)))


# ── Main build ────────────────────────────────────────────────────────────────

def build_release(
    cfg: ReleaseConfig,
    output_dir: Path,
    build_zip: bool = False,
    dry_run: bool = False,
    readme_sections: dict | None = None,
    runs_root: Path = RUNS_ROOT,
    progress_cb: ProgressCb | None = None,
) -> dict:
    def _prog(pct: int, step: str):
        if progress_cb:
            progress_cb(pct, step)

    artifacts = cfg.artifacts
    result: dict = {
        "success": False,
        "output_path": None,
        "zip_path": None,
        "errors": [],
        "warnings": [],
        "counts": {},
    }

    # ── Step 1: Validate ──────────────────────────────────────────────────────
    _prog(2, "Validating configuration…")
    active_variants = [v.id for v in cfg.variants if v.enabled]
    val = validate_release(cfg.selected_runs, artifacts, active_variants, metadata={
        "pkg_name": cfg.pkg_name,
        "splits": cfg.splits,
    })
    if val.status == "error":
        result["errors"] = val.errors
        return result
    result["warnings"] = list(val.warnings)

    if dry_run:
        _prog(100, "Dry run complete")
        result["success"] = True
        result["output_path"] = str(output_dir / cfg.pkg_name)
        return result

    # ── Step 2: Staging folder ────────────────────────────────────────────────
    _prog(5, "Creating staging folder…")
    pkg_dir = output_dir / cfg.pkg_name
    if pkg_dir.exists():
        shutil.rmtree(pkg_dir)
    pkg_dir.mkdir(parents=True)

    rng = random.Random(cfg.splits.get("seed", 42))
    randomize = cfg.anonymize.get("randomize_filenames", False)

    active_variant_list = [v for v in cfg.variants if v.enabled]
    total_frames_est = max(
        sum(r.image_count for r in cfg.selected_runs) * len(active_variant_list), 1
    )
    frames_done = 0

    # Per-variant actual counts for manifest
    variant_stats: dict[str, dict] = {}

    # resize quality from cfg if available
    resize_quality = cfg.artifacts.get("_resize_quality", 85)
    if isinstance(resize_quality, bool):
        resize_quality = 85

    # ── Step 3: Build variants ─────────────────────────────────────────────────
    for variant in active_variant_list:
        meta_only = variant.transforms.get("meta_only", False)
        do_resize = (not meta_only) and bool(variant.transforms.get("resize")) and artifacts.get("resized")
        do_crop   = (not meta_only) and variant.transforms.get("crop") and artifacts.get("crops")
        resize_cfg = variant.transforms.get("resize") or {}

        vdir = pkg_dir / "variants" / variant.name
        vstats = {"images": 0, "annotations": 0, "split_counts": {"train": 0, "val": 0, "test": 0}}

        # Build split → [(run_path, frame)] mapping
        split_assignment: dict[str, list[tuple[Path, dict]]] = {"train": [], "val": [], "test": []}

        for run in cfg.selected_runs:
            _prog(
                10 + int(60 * frames_done / total_frames_est),
                f"Staging — {variant.name} / {run.run_id[:20]}…",
            )
            run_path = runs_root / run.run_id
            frames = _load_frames(run_path)
            if not frames:
                result["warnings"].append(f"No frames for run {run.run_id}")
                frames_done += run.image_count
                continue

            for split_name, split_data in _stratified_split(frames, cfg.splits, rng.randint(0, 99999)).items():
                for frame in split_data:
                    split_assignment[split_name].append((run_path, frame))

            frames_done += run.image_count

        # Copy files per split
        for split_name, run_frame_pairs in split_assignment.items():
            if not run_frame_pairs:
                continue
            sdir = vdir / split_name

            split_frames_per_run: dict[Path, list[dict]] = {}

            for run_path, frame in run_frame_pairs:
                image_id = _image_id_from_frame(frame)   # "IMG000001" — used for all lookups
                img_rel  = frame.get("image_rel_path", "")
                src_img  = run_path / "raw" / img_rel if img_rel else None
                sam_path = _sam3_path(run_path, image_id)

                # ── Raw images ────────────────────────────────────────────
                if not meta_only and artifacts.get("raw_images") and src_img and src_img.exists():
                    _copy_image(src_img, sdir / "images", randomize, rng)
                    vstats["images"] += 1
                    vstats["split_counts"][split_name] += 1

                # ── Resized images ────────────────────────────────────────
                if do_resize and src_img and src_img.exists():
                    try:
                        _resize_image(
                            src_img,
                            sdir / "images_resized",
                            mode=resize_cfg.get("mode", "longest"),
                            value=int(resize_cfg.get("value", 1024)),
                            randomize=randomize,
                            rng=rng,
                            quality=resize_quality,
                        )
                    except Exception as exc:
                        log.warning("resize failed %s: %s", src_img.name, exc)

                # ── Crops ─────────────────────────────────────────────────
                if do_crop and src_img and src_img.exists():
                    _crop_image(src_img, sam_path, sdir / "crops", randomize, rng)

                # ── SAM3 annotations ──────────────────────────────────────
                if artifacts.get("ann_sam") and sam_path.exists():
                    ann_dst = sdir / "annotations"
                    ann_dst.mkdir(parents=True, exist_ok=True)
                    shutil.copy2(sam_path, ann_dst / sam_path.name)
                    vstats["annotations"] += 1

                # ── Overlays ──────────────────────────────────────────────
                if not meta_only and artifacts.get("overlays"):
                    ovl = _overlay_path(run_path, image_id)
                    if ovl.exists():
                        ovl_dst = sdir / "overlays"
                        ovl_dst.mkdir(parents=True, exist_ok=True)
                        shutil.copy2(ovl, ovl_dst / ovl.name)

                # Collect for per-split COCO
                split_frames_per_run.setdefault(run_path, []).append(frame)

            # ── COCO JSON ─────────────────────────────────────────────────
            if artifacts.get("ann_coco") and split_frames_per_run:
                all_frames = [f for fl in split_frames_per_run.values() for f in fl]
                coco = _build_multi_run_coco(split_frames_per_run, cfg.classes, split_name)
                coco_path = sdir / "annotations" / f"instances_{split_name}.json"
                coco_path.parent.mkdir(parents=True, exist_ok=True)
                coco_path.write_text(json.dumps(coco, indent=2, ensure_ascii=False), encoding="utf-8")

        variant_stats[variant.id] = vstats
        log.info("variant %-20s  images=%d  annotations=%d",
                 variant.name, vstats["images"], vstats["annotations"])

    # ── Step 4: Session metadata ───────────────────────────────────────────────
    if artifacts.get("session_meta"):
        _prog(76, "Copying session metadata…")
        meta_dir = pkg_dir / "meta"
        for run in cfg.selected_runs:
            _copy_session_meta(runs_root / run.run_id, meta_dir, cfg.anonymize)

    # ── Step 5: Top-level generated files ─────────────────────────────────────
    _prog(80, "Writing manifest.json…")
    manifest = build_manifest(cfg, build_stats=variant_stats)
    (pkg_dir / "manifest.json").write_text(manifest_to_json(manifest), encoding="utf-8")

    _prog(82, "Generating README.md…")
    readme = build_readme(cfg, readme_sections)
    (pkg_dir / "README.md").write_text(readme, encoding="utf-8")

    _prog(84, "Writing LICENSE…")
    license_text = get_license_text(cfg.license_tier, cfg.license_spdx)
    (pkg_dir / "LICENSE").write_text(license_text, encoding="utf-8")

    if artifacts.get("classes_file") and cfg.classes:
        _prog(86, "Writing classes.txt…")
        lines = [f"{c['id']}\t{c.get('label', c['id'])}\t{c.get('count', 0)}" for c in cfg.classes]
        (pkg_dir / "classes.txt").write_text("\n".join(lines) + "\n", encoding="utf-8")

    # ── Step 6: Cover image ───────────────────────────────────────────────────
    if artifacts.get("cover_image"):
        _prog(87, "Copying cover image…")
        cover_src = _find_cover_image(cfg, runs_root)
        if cover_src:
            shutil.copy2(cover_src, pkg_dir / "cover.jpg")
        else:
            result["warnings"].append("Cover image not found (object_reference missing).")

    # ── Step 7: Kaggle metadata ───────────────────────────────────────────────
    if cfg.kaggle:
        kaggle_meta = manifest.get("kaggle")
        if kaggle_meta:
            (pkg_dir / "dataset-metadata.json").write_text(
                json.dumps(kaggle_meta, indent=2), encoding="utf-8"
            )

    # ── Step 8: Checksums ─────────────────────────────────────────────────────
    if artifacts.get("checksums"):
        _prog(89, "Computing SHA-256 checksums…")
        _write_checksums(pkg_dir)

    # ── Step 9: Post-build validation ─────────────────────────────────────────
    _prog(92, "Validating built package…")
    post_errors = _validate_built_package(pkg_dir, active_variant_list, artifacts)
    if post_errors:
        result["errors"].extend(post_errors)
        result["success"] = False
        return result

    total_images_copied = sum(v["images"] for v in variant_stats.values())
    result["success"] = True
    result["output_path"] = str(pkg_dir)
    result["counts"] = {
        "images": total_images_copied,
        "variants": len(active_variant_list),
        "runs": len(cfg.selected_runs),
        "per_variant": {
            vid: {
                "images": vs["images"],
                "annotations": vs["annotations"],
                "split_counts": vs["split_counts"],
            }
            for vid, vs in variant_stats.items()
        },
    }

    # ── Step 10: ZIP ──────────────────────────────────────────────────────────
    if build_zip:
        _prog(94, "Creating ZIP archive…")
        zip_path = output_dir / f"{cfg.pkg_name}.zip"
        with zipfile.ZipFile(zip_path, "w", zipfile.ZIP_DEFLATED, compresslevel=6) as zf:
            for file in sorted(pkg_dir.rglob("*")):
                if file.is_file():
                    zf.write(file, file.relative_to(output_dir))
        result["zip_path"] = str(zip_path)
        log.info("zip  path=%s  size_mb=%.1f", zip_path, zip_path.stat().st_size / 1e6)

    _prog(100, "Done ✓")
    log.info("build complete  pkg=%s  images=%d  variants=%d",
             cfg.pkg_name, total_images_copied, len(active_variant_list))
    return result


# ── Helpers ────────────────────────────────────────────────────────────────────

def _build_multi_run_coco(
    split_frames_per_run: dict[Path, list[dict]],
    categories: list[dict],
    split_name: str,
) -> dict:
    merged_images, merged_annotations = [], []
    merged_cats = None
    img_offset = ann_offset = 0

    for run_path, frames in split_frames_per_run.items():
        coco = build_coco_json(frames, run_path, categories, split_name)
        if merged_cats is None:
            merged_cats = coco["categories"]
        id_remap = {}
        for img in coco["images"]:
            new_id = img["id"] + img_offset
            id_remap[img["id"]] = new_id
            merged_images.append({**img, "id": new_id, "run_id": run_path.name})
        for ann in coco["annotations"]:
            merged_annotations.append({
                **ann,
                "id": ann["id"] + ann_offset,
                "image_id": id_remap.get(ann["image_id"], ann["image_id"] + img_offset),
            })
        img_offset += len(coco["images"])
        ann_offset += len(coco["annotations"])

    return {
        "info": {"description": f"COCO instances — {split_name} split (merged)",
                 "version": "1.0", "contributor": "QBOT Release Studio"},
        "licenses": [],
        "categories": merged_cats or [],
        "images": merged_images,
        "annotations": merged_annotations,
    }


def _validate_built_package(pkg_dir: Path, active_variants: list, artifacts: dict) -> list[str]:
    errors: list[str] = []

    manifest_path = pkg_dir / "manifest.json"
    if not manifest_path.exists():
        errors.append("manifest.json missing from built package")
    else:
        try:
            json.loads(manifest_path.read_text(encoding="utf-8"))
            for bad in ("C:\\", "C:/", "/home/", "/Users/"):
                if bad in manifest_path.read_text():
                    errors.append(f"manifest.json contains absolute path ({bad}…)")
                    break
        except json.JSONDecodeError as exc:
            errors.append(f"manifest.json is not valid JSON: {exc}")

    if artifacts.get("readme") and not (pkg_dir / "README.md").exists():
        errors.append("README.md missing from built package")

    if not (pkg_dir / "LICENSE").exists():
        errors.append("LICENSE file missing from built package")

    variants_dir = pkg_dir / "variants"
    if active_variants:
        if not variants_dir.is_dir():
            errors.append("variants/ directory missing")
        else:
            for v in active_variants:
                if not (variants_dir / v.name).is_dir():
                    errors.append(f"Variant directory missing: variants/{v.name}/")

    return errors
