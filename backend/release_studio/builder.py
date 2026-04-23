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
from .coco_builder import write_coco_json

RUNS_ROOT = Path(r"C:\dev\GLMCV\runs")

log = logging.getLogger(__name__)

ProgressCb = Callable[[int, str], None]  # (pct, step_label)

# Internal files / directories that must never be copied to a customer package.
_BLOCKED_NAMES = {
    "session_internal.json",
    "session_raw.json",
    "device_log.txt",
    "rig_metadata.json",
    "telemetry.json",
    "capture_log.csv",
}
_BLOCKED_SUFFIXES = {".log", ".tmp", ".bak", ".DS_Store"}
_BLOCKED_DIRS = {"__pycache__", ".git", "_private", "internal_only"}


def _is_safe_file(path: Path) -> bool:
    """Return True only if this file is safe to include in a customer package."""
    if path.name in _BLOCKED_NAMES:
        return False
    if path.suffix.lower() in _BLOCKED_SUFFIXES:
        return False
    for part in path.parts:
        if part in _BLOCKED_DIRS:
            return False
    return True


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


def _stratified_split(frames: list[dict], splits: dict, seed: int) -> dict[str, list[dict]]:
    """Split frames into train/val/test."""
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


def _copy_image(src: Path, dst: Path, randomize: bool, rng: random.Random | None = None) -> str:
    """Copy image to dst folder. Returns the final filename used."""
    if randomize and rng:
        stem = format(rng.randint(0, 99_999_999), "08d")
        name = f"{stem}{src.suffix}"
    else:
        name = src.name
    dst.mkdir(parents=True, exist_ok=True)
    shutil.copy2(src, dst / name)
    return name


def _sam3_path(run_path: Path, frame_id: str) -> Path:
    """Canonical path for a per-image SAM3 annotation file."""
    return run_path / "internal" / "annotation" / "sam3" / "per_image" / f"{frame_id}.sam3.json"


def _overlay_path(run_path: Path, frame_id: str) -> Path:
    """Canonical path for a pre-rendered overlay image."""
    return run_path / "internal" / "annotation" / "sam3" / "overlays" / f"{frame_id}.overlay.jpg"


def _crop_path(run_path: Path, frame_id: str) -> Path:
    """Canonical path for a cropped ROI image."""
    return run_path / "internal" / "annotation" / "sam3" / "cropped_images" / f"{frame_id}.jpg"


def _sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def _write_checksums(pkg_dir: Path) -> None:
    """Write checksums.sha256 for all files in the package (excluding the checksum file itself)."""
    lines = []
    for file in sorted(pkg_dir.rglob("*")):
        if file.is_file() and file.name != "checksums.sha256":
            digest = _sha256_file(file)
            rel = file.relative_to(pkg_dir).as_posix()
            lines.append(f"{digest}  {rel}")
    (pkg_dir / "checksums.sha256").write_text("\n".join(lines) + "\n", encoding="utf-8")


def _find_cover_image(cfg: ReleaseConfig, runs_root: Path) -> Path | None:
    """
    Find the best cover image for this release.
    Priority:
      1. object_reference_full.jpg from the first selected run
      2. Any .jpg in internal/setup/object_reference/
      3. None
    """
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


def build_release(
    cfg: ReleaseConfig,
    output_dir: Path,
    build_zip: bool = False,
    dry_run: bool = False,
    readme_sections: dict | None = None,
    runs_root: Path = RUNS_ROOT,
    progress_cb: ProgressCb | None = None,
) -> dict:
    """
    Build the release package.

    Returns a result dict: {success, output_path, zip_path, errors, warnings, counts}.
    With dry_run=True writes no files but returns what would be built.
    progress_cb(pct: int, step: str) is called throughout for polling.
    """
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

    # ── Step 1: Validation gate ────────────────────────────────────────────────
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

    # ── Step 2: Staging folder ─────────────────────────────────────────────────
    _prog(5, "Creating staging folder…")
    pkg_dir = output_dir / cfg.pkg_name
    if pkg_dir.exists():
        shutil.rmtree(pkg_dir)
    pkg_dir.mkdir(parents=True)

    rng = random.Random(cfg.splits.get("seed", 42))
    randomize = cfg.anonymize.get("randomize_filenames", False)

    # Total image-copy operations for accurate progress tracking
    active_variant_list = [v for v in cfg.variants if v.enabled]
    total_frames_est = max(
        sum(r.image_count for r in cfg.selected_runs) * len(active_variant_list),
        1,
    )
    frames_done = 0

    # Per-variant stats (collected during build, used by manifest)
    # { variant_id: { "images": N, "annotations": N, "split_counts": {train, val, test} } }
    variant_stats: dict[str, dict] = {}

    # ── Step 3: Build variants ─────────────────────────────────────────────────
    for variant in active_variant_list:
        meta_only = variant.transforms.get("meta_only", False)
        vdir = pkg_dir / "variants" / variant.name

        vstats = {"images": 0, "annotations": 0, "split_counts": {"train": 0, "val": 0, "test": 0}}

        # Collect all frames per run with their split assignment for this variant
        # { split_name: [(run_path, frame), ...] }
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

            split_frames = _stratified_split(frames, cfg.splits, rng.randint(0, 99999))

            for split_name, split_data in split_frames.items():
                for frame in split_data:
                    split_assignment[split_name].append((run_path, frame))

            frames_done += run.image_count

        # Now copy files for each split
        for split_name, run_frame_pairs in split_assignment.items():
            if not run_frame_pairs:
                continue
            sdir = vdir / split_name

            # Collect split-level frames per run for COCO generation later
            split_frames_per_run: dict[Path, list[dict]] = {}

            for run_path, frame in run_frame_pairs:
                frame_id = frame.get("frame_id", "")

                # ── Raw images ────────────────────────────────────────────────
                if not meta_only and artifacts.get("raw_images"):
                    img_rel = frame.get("image_rel_path", "")
                    src_img = run_path / "raw" / img_rel if img_rel else None
                    if src_img and src_img.exists() and _is_safe_file(src_img):
                        _copy_image(src_img, sdir / "images", randomize, rng)
                        vstats["images"] += 1
                        vstats["split_counts"][split_name] += 1

                # ── SAM3 annotations (per-image JSON) ─────────────────────────
                if artifacts.get("ann_sam") and frame_id:
                    sam = _sam3_path(run_path, frame_id)
                    if sam.exists():
                        ann_dst = sdir / "annotations"
                        ann_dst.mkdir(parents=True, exist_ok=True)
                        shutil.copy2(sam, ann_dst / sam.name)
                        vstats["annotations"] += 1

                # ── Overlays (only for images in this split) ──────────────────
                if not meta_only and artifacts.get("overlays") and frame_id:
                    overlay = _overlay_path(run_path, frame_id)
                    if overlay.exists():
                        ovl_dst = sdir / "overlays"
                        ovl_dst.mkdir(parents=True, exist_ok=True)
                        shutil.copy2(overlay, ovl_dst / overlay.name)

                # ── Crops ─────────────────────────────────────────────────────
                if not meta_only and artifacts.get("crops") and frame_id:
                    crop = _crop_path(run_path, frame_id)
                    if crop.exists():
                        crop_dst = sdir / "crops"
                        crop_dst.mkdir(parents=True, exist_ok=True)
                        shutil.copy2(crop, crop_dst / crop.name)

                # Collect for COCO generation
                if run_path not in split_frames_per_run:
                    split_frames_per_run[run_path] = []
                split_frames_per_run[run_path].append(frame)

            # ── COCO JSON (aggregated per split) ─────────────────────────────
            if artifacts.get("ann_coco"):
                all_frames_for_split = [
                    f for frames_list in split_frames_per_run.values() for f in frames_list
                ]
                if all_frames_for_split:
                    # Use the first run path for SAM3 lookup (multi-run: iterate per run)
                    # For multi-run COCO we build one JSON per run and combine
                    combined_coco = _build_multi_run_coco(
                        split_frames_per_run, cfg.classes, split_name
                    )
                    coco_path = sdir / "annotations" / f"instances_{split_name}.json"
                    coco_path.parent.mkdir(parents=True, exist_ok=True)
                    coco_path.write_text(
                        json.dumps(combined_coco, indent=2, ensure_ascii=False),
                        encoding="utf-8",
                    )

        variant_stats[variant.id] = vstats
        log.info(
            "variant %-20s  images=%d  annotations=%d",
            variant.name, vstats["images"], vstats["annotations"],
        )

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
            log.info("cover image  src=%s", cover_src)
        else:
            result["warnings"].append("Cover image not found in any selected run (object_reference missing).")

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

    # ── Step 9: Build validation ──────────────────────────────────────────────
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
            vid: {"images": vs["images"], "annotations": vs["annotations"],
                  "split_counts": vs["split_counts"]}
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
                    # Arc name relative to output_dir so the ZIP extracts to pkg_name/
                    zf.write(file, file.relative_to(output_dir))
        result["zip_path"] = str(zip_path)
        log.info("zip created  path=%s  size_mb=%.1f", zip_path, zip_path.stat().st_size / 1e6)

    _prog(100, "Done ✓")
    log.info(
        "build complete  pkg=%s  images=%d  variants=%d  zip=%s",
        cfg.pkg_name, total_images_copied, len(active_variant_list), result.get("zip_path"),
    )
    return result


# ── Helpers ────────────────────────────────────────────────────────────────────

def _build_multi_run_coco(
    split_frames_per_run: dict[Path, list[dict]],
    categories: list[dict],
    split_name: str,
) -> dict:
    """Build a single merged COCO JSON from frames across multiple runs."""
    from .coco_builder import build_coco_json

    # Build per-run COCOs and merge them
    merged_images = []
    merged_annotations = []
    merged_cats = None
    img_offset = 0
    ann_offset = 0

    for run_path, frames in split_frames_per_run.items():
        coco = build_coco_json(frames, run_path, categories, split_name)

        if merged_cats is None:
            merged_cats = coco["categories"]

        # Re-index image and annotation IDs to avoid collisions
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
        "info": {
            "description": f"COCO instances — {split_name} split (merged)",
            "version": "1.0",
            "contributor": "QBOT Release Studio",
        },
        "licenses": [],
        "categories": merged_cats or [],
        "images": merged_images,
        "annotations": merged_annotations,
    }


def _validate_built_package(
    pkg_dir: Path,
    active_variants: list,
    artifacts: dict,
) -> list[str]:
    """
    Post-build sanity check. Returns a list of error strings (empty = pass).
    Checks:
      - manifest.json exists and is valid JSON
      - README.md exists
      - LICENSE exists
      - Each enabled variant directory exists
      - No absolute paths in manifest
    """
    errors: list[str] = []

    manifest_path = pkg_dir / "manifest.json"
    if not manifest_path.exists():
        errors.append("manifest.json missing from built package")
    else:
        try:
            m = json.loads(manifest_path.read_text(encoding="utf-8"))
            # Check no absolute paths leaked
            manifest_str = manifest_path.read_text()
            for bad in ("C:\\", "C:/", "/home/", "/Users/"):
                if bad in manifest_str:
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
            errors.append("variants/ directory missing from built package")
        else:
            for v in active_variants:
                vdir = variants_dir / v.name
                if not vdir.is_dir():
                    errors.append(f"Variant directory missing: variants/{v.name}/")

    return errors
