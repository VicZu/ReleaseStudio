import os
from pathlib import Path
from fastapi import APIRouter
from pydantic import BaseModel
from release_studio.contracts import RunInfo
from release_studio.manifest_builder import ReleaseConfig, VariantConfig
from release_studio.builder import build_release

router = APIRouter()

OUTPUT_DIR = Path(r"C:\dev\ReleaseStudio\output")


class BuildRequest(BaseModel):
    runs: list[dict]
    pkg_name: str
    pkg_version: str
    pkg_distributor: str
    pkg_description: str
    citation: str = ""
    intended_use: str = ""
    out_of_scope: str = ""
    provenance: str = ""
    task_types: list[str] = []
    tags: list[str] = []
    license_tier: str = "commercial"
    license_spdx: str = "QBOT-Commercial-1.0"
    anonymize: dict = {}
    splits: dict = {}
    classes: list[dict] = []
    variants: list[dict] = []
    artifacts: dict[str, bool] = {}
    kaggle: bool = False
    dry_run: bool = False
    build_zip: bool = True
    readme_sections: dict | None = None


@router.post("/build")
def post_build(req: BuildRequest) -> dict:
    selected = [
        RunInfo(
            run_id=r["run_id"],
            display_name=r.get("display_name", r["run_id"]),
            image_count=r.get("image_count", 0),
            annotation_present=r.get("annotation_present", False),
            has_session_json=r.get("has_session_json", False),
            frame_index_path=r.get("frame_index_path", ""),
        )
        for r in req.runs
    ]

    variant_objs = [
        VariantConfig(
            id=v["id"],
            name=v["name"],
            enabled=v.get("enabled", True),
            transforms=v.get("transforms", {}),
            purpose=v.get("purpose", ""),
            short=v.get("short", ""),
        )
        for v in req.variants
    ]

    cfg = ReleaseConfig(
        pkg_name=req.pkg_name,
        pkg_version=req.pkg_version,
        pkg_distributor=req.pkg_distributor,
        pkg_description=req.pkg_description,
        citation=req.citation,
        intended_use=req.intended_use,
        out_of_scope=req.out_of_scope,
        provenance=req.provenance,
        task_types=req.task_types,
        tags=req.tags,
        license_tier=req.license_tier,
        license_spdx=req.license_spdx,
        anonymize=req.anonymize,
        splits=req.splits,
        selected_runs=selected,
        classes=req.classes,
        variants=variant_objs,
        artifacts=req.artifacts,
        kaggle=req.kaggle,
    )

    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    result = build_release(cfg, OUTPUT_DIR, build_zip=req.build_zip, dry_run=req.dry_run,
                           readme_sections=req.readme_sections)
    return result
