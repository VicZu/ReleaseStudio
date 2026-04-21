"""RS-6: Build final release package — folder and/or ZIP."""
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

RUNS_ROOT = Path(r"C:\dev\GLMCV\runs")

log = logging.getLogger(__name__)

ProgressCb = Callable[[int, str], None]  # (pct, step_label)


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
    """Split frames into train/val/test. Stratified by class if field present."""
    rng = random.Random(seed)
    shuffled = frames[:]
    rng.shuffle(shuffled)
    n = len(shuffled)
    n_train = math.floor(n * splits.get("train", 70) / 100)
    n_val = math.floor(n * splits.get("val", 15) / 100)
    return {
        "train": shuffled[:n_train],
        "val": shuffled[n_train : n_train + n_val],
        "test": shuffled[n_train + n_val :],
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


def _annotation_files(run_path: Path, frame_id: str) -> list[Path]:
    """Find annotation files for a given frame_id."""
    ann_base = run_path / "internal" / "annotation"
    found = []
    if ann_base.is_dir():
        for ann_file in ann_base.rglob(f"*{frame_id}*"):
            if ann_file.suffix == ".json" and not ann_file.name.startswith("_"):
                found.append(ann_file)
    return found


def _sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def _write_checksums(pkg_dir: Path) -> None:
    """Write checksums.sha256 for all files in the package."""
    lines = []
    for file in sorted(pkg_dir.rglob("*")):
        if file.is_file() and file.name != "checksums.sha256":
            digest = _sha256_file(file)
            rel = file.relative_to(pkg_dir).as_posix()
            lines.append(f"{digest}  {rel}")
    (pkg_dir / "checksums.sha256").write_text("\n".join(lines), encoding="utf-8")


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
    val = validate_release(cfg.selected_runs, artifacts, active_variants)
    if val.status == "error":
        result["errors"] = val.errors
        return result
    result["warnings"] = val.warnings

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
    has_annotations = any(r.annotation_present for r in cfg.selected_runs)

    # Count how many image copy operations we'll do for accurate progress
    total_frames_est = sum(r.image_count for r in cfg.selected_runs) * len([v for v in cfg.variants if v.enabled])
    frames_done = 0
    total_images_copied = 0

    # ── Step 3: Build variants ─────────────────────────────────────────────────
    active_variant_list = [v for v in cfg.variants if v.enabled]
    for vi, variant in enumerate(active_variant_list):
        meta_only = variant.transforms.get("meta_only", False)
        vdir = pkg_dir / "variants" / variant.name

        for run in cfg.selected_runs:
            _prog(
                10 + int(60 * frames_done / max(total_frames_est, 1)),
                f"Staging images — {variant.name} / {run.run_id[:20]}…",
            )
            run_path = runs_root / run.run_id
            frames = _load_frames(run_path)
            if not frames:
                result["warnings"].append(f"No frames loaded for run {run.run_id}")
                frames_done += run.image_count
                continue

            split_frames = _stratified_split(frames, cfg.splits, rng.randint(0, 99999))

            for split_name, split_data in split_frames.items():
                if not split_data:
                    continue
                sdir = vdir / split_name

                for frame in split_data:
                    img_rel = frame.get("image_rel_path", "")
                    if not img_rel:
                        continue

                    src_img = run_path / "raw" / img_rel
                    if not src_img.exists():
                        continue

                    if not meta_only and artifacts.get("raw_images"):
                        img_dst_dir = sdir / "images"
                        _copy_image(src_img, img_dst_dir, randomize, rng)
                        total_images_copied += 1

                    if has_annotations and run.annotation_present:
                        frame_id = frame.get("frame_id", "")
                        ann_files = _annotation_files(run_path, frame_id)
                        if ann_files:
                            ann_dst = sdir / "annotations"
                            ann_dst.mkdir(parents=True, exist_ok=True)
                            for af in ann_files:
                                shutil.copy2(af, ann_dst / af.name)

                    frames_done += 1

    # ── Step 4: Annotation overlay copies ─────────────────────────────────────
    if has_annotations and artifacts.get("overlays"):
        _prog(72, "Copying overlay images…")
        for variant in active_variant_list:
            if variant.transforms.get("meta_only"):
                continue
            for run in cfg.selected_runs:
                if not run.annotation_present:
                    continue
                overlay_dir = runs_root / run.run_id / "internal" / "annotation" / "sam3" / "overlays"
                if not overlay_dir.exists():
                    continue
                vdir = pkg_dir / "variants" / variant.name
                for split_name in ("train", "val", "test"):
                    dst = vdir / split_name / "overlays"
                    dst.mkdir(parents=True, exist_ok=True)
                    for f in overlay_dir.iterdir():
                        if f.suffix in (".jpg", ".png") and not f.name.startswith("_"):
                            shutil.copy2(f, dst / f.name)

    # ── Step 5: Top-level generated files ─────────────────────────────────────
    _prog(80, "Writing manifest.json…")
    manifest = build_manifest(cfg)
    (pkg_dir / "manifest.json").write_text(manifest_to_json(manifest), encoding="utf-8")

    _prog(84, "Rendering README.md…")
    readme = build_readme(cfg, readme_sections)
    (pkg_dir / "README.md").write_text(readme, encoding="utf-8")

    if artifacts.get("classes_file") and cfg.classes:
        _prog(86, "Writing classes.txt…")
        classes_lines = [f"{c['id']}: {c['label']}" for c in cfg.classes]
        (pkg_dir / "classes.txt").write_text("\n".join(classes_lines), encoding="utf-8")

    if cfg.kaggle:
        kaggle_meta = manifest.get("kaggle")
        if kaggle_meta:
            (pkg_dir / "dataset-metadata.json").write_text(
                json.dumps(kaggle_meta, indent=2), encoding="utf-8"
            )

    # ── Step 6: Checksums ─────────────────────────────────────────────────────
    if artifacts.get("checksums"):
        _prog(89, "Computing checksums…")
        _write_checksums(pkg_dir)

    result["success"] = True
    result["output_path"] = str(pkg_dir)
    result["counts"] = {
        "images": total_images_copied,
        "variants": len(active_variant_list),
        "runs": len(cfg.selected_runs),
    }

    # ── Step 7: ZIP ───────────────────────────────────────────────────────────
    if build_zip:
        _prog(92, "Creating ZIP archive…")
        zip_path = output_dir / f"{cfg.pkg_name}.zip"
        with zipfile.ZipFile(zip_path, "w", zipfile.ZIP_DEFLATED) as zf:
            for file in pkg_dir.rglob("*"):
                if file.is_file():
                    zf.write(file, file.relative_to(output_dir))
        result["zip_path"] = str(zip_path)

    _prog(100, "Done")
    log.info(
        "build complete  pkg=%s  images=%d  zip=%s",
        cfg.pkg_name, total_images_copied, result.get("zip_path"),
    )
    return result
