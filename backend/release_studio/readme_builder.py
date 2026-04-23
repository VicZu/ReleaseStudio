"""RS-PKG: Generate README.md from selected sections."""
from .manifest_builder import ReleaseConfig

# Matches state.jsx readmeSections keys exactly
DEFAULT_SECTIONS = {
    "overview": True,
    "tasks": True,
    "structure": True,
    "variants": True,
    "splits": True,
    "image_format": True,
    "annotation_format": True,
    "calibration": False,
    "usage": True,
    "notes": True,
    "license": True,
    "checksums": False,
    "contact": True,
}

_TASK_LABELS = {
    "classification": "Classification",
    "segmentation":   "Instance segmentation",
    "detection":      "Object detection",
    "keypoint":       "Keypoint / pose estimation",
    "pose_6dof":      "6-DoF pose estimation",
    "ocr":            "OCR / text recognition",
}


def build_readme(cfg: ReleaseConfig, readme_sections: dict[str, bool] | None = None) -> str:
    sections = {**DEFAULT_SECTIONS, **(readme_sections or {})}
    has_annotations = any(r.annotation_present for r in cfg.selected_runs)
    has_calibration = cfg.artifacts.get("calibration", False)
    has_checksums = cfg.artifacts.get("checksums", False)
    active_variants = [v for v in cfg.variants if v.enabled]

    lines: list[str] = []

    # ── Header ────────────────────────────────────────────────────────────────
    lines.append(f"# {cfg.pkg_name}")
    lines.append("")
    if cfg.pkg_distributor:
        lines.append(f"**Distributor:** {cfg.pkg_distributor}  ")
    lines.append(f"**Version:** {cfg.pkg_version}  ")
    lines.append(f"**License:** {cfg.license_spdx}  ")
    lines.append("")

    # ── Overview ──────────────────────────────────────────────────────────────
    if sections.get("overview"):
        lines.append("## Overview")
        lines.append("")
        lines.append(cfg.pkg_description or "No description provided.")
        lines.append("")
        if cfg.provenance:
            lines.append(f"**Capture:** {cfg.provenance}")
            lines.append("")
        if cfg.intended_use:
            lines.append(f"**Intended use:** {cfg.intended_use}")
            lines.append("")
        if cfg.out_of_scope:
            lines.append(f"**Out of scope:** {cfg.out_of_scope}")
            lines.append("")

    # ── Supported Tasks ───────────────────────────────────────────────────────
    if sections.get("tasks") and cfg.task_types:
        lines.append("## Supported Tasks")
        lines.append("")
        for task in cfg.task_types:
            label = _TASK_LABELS.get(task, task.replace("_", " ").title())
            lines.append(f"- {label}")
        lines.append("")

    # ── Dataset Structure ─────────────────────────────────────────────────────
    if sections.get("structure"):
        lines.append("## Dataset Structure")
        lines.append("")
        lines.append("```")
        lines.append(f"{cfg.pkg_name}/")
        lines.append("  README.md")
        lines.append("  manifest.json")
        lines.append("  LICENSE")
        if cfg.artifacts.get("classes_file"):
            lines.append("  classes.txt")
        if cfg.artifacts.get("cover_image"):
            lines.append("  cover.jpg")
        if cfg.artifacts.get("checksums"):
            lines.append("  checksums.sha256")
        lines.append("  variants/")
        for v in active_variants:
            lines.append(f"    {v.name}/")
            if v.transforms.get("meta_only"):
                lines.append(f"      annotations/      # annotations only, no images")
            else:
                for s in ("train", "val", "test"):
                    lines.append(f"      {s}/")
                    lines.append(f"        images/")
                    if has_annotations and cfg.artifacts.get("ann_sam"):
                        lines.append(f"        annotations/  # per-image SAM3 JSON")
                    if has_annotations and cfg.artifacts.get("ann_coco"):
                        lines.append(f"        annotations/  # instances_{s}.json (COCO)")
                    if cfg.artifacts.get("overlays") and has_annotations:
                        lines.append(f"        overlays/     # visualisation only")
        lines.append("```")
        lines.append("")

    # ── Variants ──────────────────────────────────────────────────────────────
    if sections.get("variants") and active_variants:
        lines.append("## Variants")
        lines.append("")
        lines.append(
            "This release contains multiple dataset variants. "
            "Each variant is a complete, self-contained version of the dataset "
            "with different transforms applied."
        )
        lines.append("")
        for v in active_variants:
            lines.append(f"### `{v.name}`")
            lines.append(f"{v.purpose}")
            t = v.transforms
            details = []
            if t.get("resize"):
                details.append(f"Resize: {t['resize'].get('mode','?')} → {t['resize'].get('value','?')} px")
            if t.get("crop"):
                details.append("ROI crop applied")
            if t.get("class_subset"):
                details.append(f"Class subset: {len(t['class_subset'])} classes")
            if t.get("meta_only"):
                details.append("Annotations only — no images")
            if t.get("include_overlays"):
                details.append("Overlay visualisations included")
            if details:
                for d in details:
                    lines.append(f"- {d}")
            lines.append("")

    # ── Splits ────────────────────────────────────────────────────────────────
    if sections.get("splits"):
        tr = cfg.splits.get("train", 70)
        va = cfg.splits.get("val", 15)
        te = cfg.splits.get("test", 15)
        seed = cfg.splits.get("seed", 42)
        lines.append("## Train / Val / Test Splits")
        lines.append("")
        lines.append(
            f"Images are partitioned into **train** ({tr}%), "
            f"**val** ({va}%), and **test** ({te}%) subsets "
            f"using a fixed random seed ({seed})."
        )
        lines.append("")
        lines.append(
            "The split is applied per-variant. "
            "Each variant's `train/`, `val/`, and `test/` folders "
            "contain the corresponding images and annotations."
        )
        lines.append("")

    # ── Image Format ──────────────────────────────────────────────────────────
    if sections.get("image_format"):
        lines.append("## Image Format")
        lines.append("")
        lines.append("- Format: JPEG")
        lines.append("- Naming: `IMGxxxxxx.jpg` (zero-padded 6-digit index)")
        if cfg.anonymize.get("randomize_filenames"):
            lines.append("- Filenames have been randomized (8-digit random integers).")
        lines.append("")

    # ── Annotation Format ─────────────────────────────────────────────────────
    if sections.get("annotation_format") and has_annotations:
        ann_formats = []
        if cfg.artifacts.get("ann_sam"):
            ann_formats.append(
                "**SAM3 JSON** (`.sam3.json` per image) — "
                "polygon masks, bounding boxes, per-instance scores."
            )
        if cfg.artifacts.get("ann_coco"):
            ann_formats.append(
                "**COCO JSON** (`instances_{split}.json`) — "
                "aggregated COCO-format instance annotations per split."
            )
        if cfg.artifacts.get("ann_yolo"):
            ann_formats.append(
                "**YOLO TXT** (`.txt` per image) — "
                "class + normalised bounding box per line."
            )
        if ann_formats:
            lines.append("## Annotation Format")
            lines.append("")
            for fmt in ann_formats:
                lines.append(f"- {fmt}")
            lines.append("")
        if cfg.artifacts.get("overlays"):
            lines.append(
                "> **Overlays** (`overlays/`) are pre-rendered visualisation images "
                "for inspection only. They are **not labels** and should not be used "
                "for training."
            )
            lines.append("")

    # ── Calibration ───────────────────────────────────────────────────────────
    if sections.get("calibration") and has_calibration:
        lines.append("## Calibration")
        lines.append("")
        lines.append("Calibration files are included in the `_calibration/` folder.")
        lines.append("")

    # ── Usage ─────────────────────────────────────────────────────────────────
    if sections.get("usage"):
        lines.append("## Usage")
        lines.append("")
        lines.append("```python")
        lines.append("from pathlib import Path")
        lines.append("import json")
        lines.append("")
        lines.append(f'dataset_root = Path("{cfg.pkg_name}")')
        lines.append('manifest = json.loads((dataset_root / "manifest.json").read_text())')
        lines.append('print(manifest["counts"])')
        lines.append("")
        if active_variants:
            v0 = active_variants[0]
            lines.append(f'# Load train images from the "{v0.name}" variant')
            lines.append(f'train_images = sorted((dataset_root / "variants" / "{v0.name}" / "train" / "images").iterdir())')
        lines.append("```")
        lines.append("")

    # ── Notes ─────────────────────────────────────────────────────────────────
    if sections.get("notes"):
        note_lines = []
        if cfg.anonymize.get("strip_timestamps"):
            note_lines.append("- Capture timestamps have been stripped from all metadata.")
        if cfg.anonymize.get("strip_exif"):
            note_lines.append("- EXIF data has been removed from all images.")
        if cfg.anonymize.get("strip_rig_ids"):
            note_lines.append("- Rig / equipment identifiers have been removed.")
        if cfg.anonymize.get("randomize_filenames"):
            note_lines.append("- Image filenames have been randomised.")
        if note_lines:
            lines.append("## Notes")
            lines.append("")
            lines.extend(note_lines)
            lines.append("")

    # ── License ───────────────────────────────────────────────────────────────
    if sections.get("license"):
        lines.append("## License")
        lines.append("")
        lines.append(
            f"This dataset is distributed under the **{cfg.license_spdx}** license. "
            "See the `LICENSE` file in this package for full terms."
        )
        lines.append("")
        if cfg.license_tier == "commercial":
            lines.append(
                "Commercial use only. Redistribution is not permitted without "
                "prior written consent from the distributor."
            )
        elif cfg.license_tier == "research":
            lines.append(
                "Academic / research use only. Attribution required. "
                "Derivatives must be shared under compatible terms."
            )
        else:
            lines.append("Open use. Attribution required under share-alike terms.")
        lines.append("")

    # ── Checksums ─────────────────────────────────────────────────────────────
    if sections.get("checksums") and has_checksums:
        lines.append("## Checksums")
        lines.append("")
        lines.append(
            "File integrity is verified by `checksums.sha256`. "
            "To verify on Linux/macOS:"
        )
        lines.append("")
        lines.append("```bash")
        lines.append("sha256sum --check checksums.sha256")
        lines.append("```")
        lines.append("")
        lines.append("On Windows (PowerShell):")
        lines.append("")
        lines.append("```powershell")
        lines.append('Get-Content checksums.sha256 | ForEach-Object {')
        lines.append('  $hash, $file = $_ -split "  ", 2')
        lines.append('  $actual = (Get-FileHash $file -Algorithm SHA256).Hash.ToLower()')
        lines.append('  if ($actual -ne $hash) { "MISMATCH: $file" } else { "OK: $file" }')
        lines.append('}')
        lines.append("```")
        lines.append("")

    # ── Contact ───────────────────────────────────────────────────────────────
    if sections.get("contact"):
        lines.append("## Contact")
        lines.append("")
        if cfg.pkg_distributor:
            lines.append(f"**Distributor:** {cfg.pkg_distributor}  ")
        if cfg.citation:
            lines.append(f"**Citation:** {cfg.citation}  ")
        lines.append("")

    return "\n".join(lines)
