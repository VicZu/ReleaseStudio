"""RS-3: Generate manifest.json matching the Phase 0 state.jsx schema exactly."""
import json
from dataclasses import dataclass, field, asdict
from typing import Any

from .contracts import RunInfo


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


def build_manifest(cfg: ReleaseConfig) -> dict:
    """Return manifest dict matching Phase 0 contract. Does not write to disk."""

    accepted_count = sum(
        r.image_count for r in cfg.selected_runs if r.annotation_present
    )

    source_runs = [
        {
            "run_id": r.run_id,
            "display_name": r.display_name,
            "image_count": r.image_count,
            "annotation_present": r.annotation_present,
        }
        for r in cfg.selected_runs
    ]

    active_variants = [
        {
            "id": v.id,
            "name": v.name,
            "transforms": v.transforms,
            "purpose": v.purpose,
            "short": v.short,
        }
        for v in cfg.variants
        if v.enabled
    ]

    outputs = [k for k, v in cfg.artifacts.items() if v]

    manifest = {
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
        "source_runs": source_runs,
        "splits": cfg.splits,
        "classes": cfg.classes,
        "variants": active_variants,
        "counts": {
            "total_images": sum(r.image_count for r in cfg.selected_runs),
            "accepted": accepted_count,
            "rejected": "N/A",
        },
        "outputs": outputs,
        "cover_image": cfg.cover_image_id or None,
        "update_cadence": cfg.update_cadence,
    }

    if cfg.kaggle:
        manifest["kaggle"] = _build_kaggle_metadata(cfg)

    return manifest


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
