"""RS-PKG-4: Generate manifest.json — schema v1.0."""
import json
from dataclasses import dataclass, field
from typing import Any

from .contracts import RunInfo

MANIFEST_VERSION = "1.0"


@dataclass
class VariantConfig:
    id: str
    name: str
    enabled: bool
    transforms: dict[str, Any]
    purpose: str
    short: str


@dataclass
class ReleaseConfig:
    # identity
    pkg_name: str
    pkg_version: str
    pkg_distributor: str
    pkg_description: str
    citation: str
    intended_use: str
    out_of_scope: str
    provenance: str
    task_types: list[str]
    tags: list[str]
    # license
    license_tier: str           # open | research | commercial
    license_spdx: str
    # privacy
    anonymize: dict[str, bool]
    # splits
    splits: dict                 # {train, val, test, seed, stratified}
    # selected content
    selected_runs: list[RunInfo]
    classes: list[dict]          # [{id, label, count}]
    variants: list[VariantConfig]
    artifacts: dict[str, bool]
    # optional
    cover_image_id: str = ""
    update_cadence: str = "As needed"
    kaggle: bool = False


def build_manifest(
    cfg: ReleaseConfig,
    build_stats: dict | None = None,
) -> dict:
    """
    Return manifest dict (schema v1.0).

    build_stats (optional) — actual counts from builder, keyed by variant id:
      {
        "original": {
          "images": 123,
          "annotations": 123,
          "split_counts": {"train": 86, "val": 18, "test": 19}
        },
        ...
      }
    When build_stats is absent, counts are estimated from RunInfo.
    """
    total_images = sum(r.image_count for r in cfg.selected_runs)
    annotated_images = sum(
        r.image_count for r in cfg.selected_runs if r.annotation_present
    )

    # ── Active variants with per-variant counts ────────────────────────────────
    active_variants = []
    for v in cfg.variants:
        if not v.enabled:
            continue
        stats = (build_stats or {}).get(v.id, {})

        # Fall back to estimated split counts from global split ratios
        if stats.get("split_counts"):
            split_counts = stats["split_counts"]
        else:
            n = stats.get("images", total_images)
            tr = cfg.splits.get("train", 70) / 100
            va = cfg.splits.get("val", 15) / 100
            n_train = int(n * tr)
            n_val = int(n * va)
            split_counts = {
                "train": n_train,
                "val": n_val,
                "test": n - n_train - n_val,
            }

        active_variants.append({
            "id": v.id,
            "name": v.name,
            "transforms": v.transforms,
            "purpose": v.purpose,
            "short": v.short,
            "image_count": stats.get("images", total_images),
            "annotation_count": stats.get("annotations", annotated_images),
            "split_counts": split_counts,
            "included_outputs": _variant_outputs(v, cfg),
        })

    # ── Source runs summary ────────────────────────────────────────────────────
    source_runs = [
        {
            "run_id": r.run_id,
            "display_name": r.display_name,
            "image_count": r.image_count,
            "annotation_present": r.annotation_present,
        }
        for r in cfg.selected_runs
    ]

    # ── Global split counts ────────────────────────────────────────────────────
    n = total_images
    tr_pct = cfg.splits.get("train", 70) / 100
    va_pct = cfg.splits.get("val", 15) / 100
    n_train = int(n * tr_pct)
    n_val = int(n * va_pct)
    global_split_counts = {
        "train": n_train,
        "val": n_val,
        "test": n - n_train - n_val,
    }

    # ── Artifacts section (what was requested) ─────────────────────────────────
    artifact_keys = [
        "raw_images", "resized", "crops", "overlays",
        "ann_sam", "ann_coco", "ann_yolo",
        "calibration", "session_meta",
        "readme", "manifest", "checksums", "classes_file", "cover_image",
    ]
    artifacts_block = {k: bool(cfg.artifacts.get(k)) for k in artifact_keys}

    # ── Cover image ────────────────────────────────────────────────────────────
    cover_image = None
    if cfg.artifacts.get("cover_image") and (cfg.cover_image_id or cfg.selected_runs):
        source_id = cfg.cover_image_id or (
            cfg.selected_runs[0].run_id if cfg.selected_runs else ""
        )
        cover_image = {
            "source_image_id": source_id,
            "export_path": "cover.jpg",
        }

    # ── Outputs list (enabled artifact keys) ─────────────────────────────────
    outputs = [k for k, v in cfg.artifacts.items() if v]

    manifest = {
        "manifest_version": MANIFEST_VERSION,
        "package_name": cfg.pkg_name,
        "version": cfg.pkg_version,
        "distributor": cfg.pkg_distributor,
        "description": cfg.pkg_description,
        "citation": cfg.citation,
        "intended_use": cfg.intended_use,
        "out_of_scope": cfg.out_of_scope,
        "provenance": cfg.provenance,
        "task_types": cfg.task_types,
        "tags": cfg.tags,
        "license": {
            "tier": cfg.license_tier,
            "spdx": cfg.license_spdx,
        },
        "privacy": cfg.anonymize,
        "runs_merged": len(cfg.selected_runs),
        "source_runs": source_runs,
        "splits": {
            **cfg.splits,
            "global_split_counts": global_split_counts,
        },
        "classes": cfg.classes,
        "variants": active_variants,
        "counts": {
            "total_images": total_images,
            "annotated_images": annotated_images,
            "classes": len(cfg.classes),
            "variants": len(active_variants),
            "runs": len(cfg.selected_runs),
        },
        "artifacts": artifacts_block,
        "outputs": outputs,
        "cover_image": cover_image,
        "update_cadence": cfg.update_cadence,
    }

    if cfg.kaggle:
        manifest["kaggle"] = _build_kaggle_metadata(cfg)

    return manifest


def _variant_outputs(v: VariantConfig, cfg: ReleaseConfig) -> list[str]:
    """List which output types are included in this variant."""
    out = []
    if cfg.artifacts.get("raw_images") and not v.transforms.get("meta_only"):
        out.append("images")
    if cfg.artifacts.get("resized") and v.transforms.get("resize") and not v.transforms.get("meta_only"):
        out.append("resized_images")
    if cfg.artifacts.get("crops") and v.transforms.get("crop"):
        out.append("crops")
    if cfg.artifacts.get("overlays") and not v.transforms.get("meta_only"):
        out.append("overlays")
    if cfg.artifacts.get("ann_sam"):
        out.append("ann_sam")
    if cfg.artifacts.get("ann_coco"):
        out.append("ann_coco")
    return out


def _build_kaggle_metadata(cfg: ReleaseConfig) -> dict:
    return {
        "title": cfg.pkg_name,
        "id": f"qbot/{cfg.pkg_name}",
        "licenses": [{"name": cfg.license_spdx}],
        "description": cfg.pkg_description,
        "keywords": cfg.tags,
    }


def manifest_to_json(manifest: dict, indent: int = 2) -> str:
    return json.dumps(manifest, indent=indent, ensure_ascii=False)
