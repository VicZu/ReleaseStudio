"""RS-4: Generate README.md from selected sections, matching Phase 0 readmeSections toggles."""
from .manifest_builder import ReleaseConfig

# Matches Phase 0 state.jsx readmeSections keys exactly
DEFAULT_SECTIONS = {
    "overview": True,
    "structure": True,
    "image_format": True,
    "annotation_format": True,
    "calibration": False,
    "usage": True,
    "notes": True,
    "license": True,
    "checksums": False,
    "contact": True,
}


def build_readme(cfg: ReleaseConfig, readme_sections: dict[str, bool] | None = None) -> str:
    sections = {**DEFAULT_SECTIONS, **(readme_sections or {})}
    has_annotations = any(r.annotation_present for r in cfg.selected_runs)
    has_calibration = cfg.artifacts.get("calibration", False)
    has_checksums = cfg.artifacts.get("checksums", False)

    lines: list[str] = []

    lines.append(f"# {cfg.pkg_name}")
    lines.append("")
    if cfg.pkg_distributor:
        lines.append(f"**Distributor:** {cfg.pkg_distributor}  ")
    lines.append(f"**Version:** {cfg.pkg_version}  ")
    lines.append(f"**License:** {cfg.license_spdx}  ")
    lines.append("")

    if sections.get("overview"):
        lines.append("## Overview")
        lines.append("")
        lines.append(cfg.pkg_description)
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

    if sections.get("structure"):
        active_variants = [v for v in cfg.variants if v.enabled]
        lines.append("## Dataset Structure")
        lines.append("")
        lines.append("```")
        lines.append(f"{cfg.pkg_name}/")
        lines.append("  README.md")
        lines.append("  manifest.json")
        if cfg.artifacts.get("classes_file"):
            lines.append("  classes.txt")
        for v in active_variants:
            lines.append(f"  variants/{v.name}/")
            splits = ["train", "val", "test"]
            for s in splits:
                lines.append(f"    {s}/")
                lines.append(f"      images/")
                if has_annotations and not v.transforms.get("meta_only"):
                    lines.append(f"      annotations/")
        lines.append("```")
        lines.append("")

    if sections.get("image_format"):
        lines.append("## Image Format")
        lines.append("")
        lines.append("- Format: JPEG")
        lines.append("- Naming: `IMGxxxxxx.jpg` (zero-padded 6-digit index)")
        if cfg.splits:
            t, v, te = cfg.splits.get("train", 70), cfg.splits.get("val", 15), cfg.splits.get("test", 15)
            lines.append(f"- Split: {t}% train / {v}% val / {te}% test (seed {cfg.splits.get('seed', 42)})")
        lines.append("")

    if sections.get("annotation_format") and has_annotations:
        ann_formats = []
        if cfg.artifacts.get("ann_sam"):
            ann_formats.append("SAM JSON (`.sam3.json`)")
        if cfg.artifacts.get("ann_coco"):
            ann_formats.append("COCO JSON (`annotations.json`)")
        if cfg.artifacts.get("ann_yolo"):
            ann_formats.append("YOLO TXT (`.txt` per image)")
        if ann_formats:
            lines.append("## Annotation Format")
            lines.append("")
            for fmt in ann_formats:
                lines.append(f"- {fmt}")
            lines.append("")

    if sections.get("calibration") and has_calibration:
        lines.append("## Calibration")
        lines.append("")
        lines.append("Calibration files are included in the `_calibration/` folder.")
        lines.append("")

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
        lines.append("```")
        lines.append("")

    if sections.get("notes"):
        lines.append("## Notes")
        lines.append("")
        if cfg.anonymize.get("strip_timestamps"):
            lines.append("- Capture timestamps have been stripped from all metadata.")
        if cfg.anonymize.get("strip_rig_ids"):
            lines.append("- Rig identifiers have been removed.")
        if cfg.anonymize.get("randomize_filenames"):
            lines.append("- Filenames have been randomized.")
        lines.append("")

    if sections.get("license"):
        lines.append("## License")
        lines.append("")
        lines.append(f"This dataset is released under the **{cfg.license_spdx}** license.")
        lines.append("")
        if cfg.license_tier == "commercial":
            lines.append("Commercial use only. Redistribution is not permitted.")
        elif cfg.license_tier == "research":
            lines.append("Research and academic use. Attribution required.")
        else:
            lines.append("Open use. Attribution required under share-alike terms.")
        lines.append("")

    if sections.get("checksums") and has_checksums:
        lines.append("## Checksums")
        lines.append("")
        lines.append("See `checksums.sha256` for file integrity verification.")
        lines.append("")

    if sections.get("contact"):
        lines.append("## Contact")
        lines.append("")
        lines.append(f"**{cfg.pkg_distributor}**")
        if cfg.citation:
            lines.append(f"Citation: {cfg.citation}")
        lines.append("")

    return "\n".join(lines)
