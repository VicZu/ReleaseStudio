"""RS-PKG-1/2: Async build jobs with progress polling."""
import uuid
import threading
import logging
from pathlib import Path

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from release_studio.contracts import RunInfo
from release_studio.manifest_builder import ReleaseConfig, VariantConfig
from release_studio.builder import build_release

router = APIRouter()
log = logging.getLogger("build")

# In-memory job store — single-user, no persistence needed
_jobs: dict[str, dict] = {}

DEFAULT_OUTPUT_DIR = Path(r"C:\dev\ReleaseStudio\builds")


class BuildRequest(BaseModel):
    runs: list[dict]
    pkg_name: str
    pkg_version: str = "v1"
    pkg_distributor: str = ""
    pkg_description: str = ""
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
    cover_image_id: str = ""   # e.g. "IMG000011" — used in manifest cover_image block
    runs_root: str = ""        # override server default if provided (e.g. C:\dev\GLMCV\runs)
    kaggle: bool = False
    dry_run: bool = False
    build_zip: bool = True
    readme_sections: dict | None = None
    output_dir: str = ""   # override DEFAULT_OUTPUT_DIR if provided


def _make_cfg(req: BuildRequest) -> ReleaseConfig:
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
    return ReleaseConfig(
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
        cover_image_id=req.cover_image_id,
        kaggle=req.kaggle,
    )


def _run_job(job_id: str, req: BuildRequest) -> None:
    """Worker thread — calls build_release and updates _jobs[job_id]."""

    def progress_cb(pct: int, step: str) -> None:
        _jobs[job_id]["progress_pct"] = pct
        _jobs[job_id]["step"] = step

    try:
        _jobs[job_id]["status"] = "building"
        cfg = _make_cfg(req)
        out_dir = Path(req.output_dir) if req.output_dir else DEFAULT_OUTPUT_DIR
        out_dir.mkdir(parents=True, exist_ok=True)

        from release_studio.builder import RUNS_ROOT as DEFAULT_RUNS_ROOT
        runs_root_path = Path(req.runs_root) if req.runs_root else DEFAULT_RUNS_ROOT

        result = build_release(
            cfg, out_dir,
            build_zip=req.build_zip,
            dry_run=req.dry_run,
            readme_sections=req.readme_sections,
            runs_root=runs_root_path,
            progress_cb=progress_cb,
        )

        _jobs[job_id].update({
            "status": "done" if result["success"] else "failed",
            "progress_pct": 100,
            "step": "Complete ✓" if result["success"] else "Failed ✗",
            "result": result,
        })
        log.info(
            "job=%s  status=%s  output=%s  images=%d",
            job_id, _jobs[job_id]["status"],
            result.get("output_path"), result.get("counts", {}).get("images", 0),
        )

    except Exception as exc:
        log.exception("job=%s  unhandled exception: %s", job_id, exc)
        _jobs[job_id].update({
            "status": "failed",
            "progress_pct": 0,
            "step": "Crashed",
            "result": {
                "success": False,
                "errors": [str(exc)],
                "warnings": [],
                "counts": {},
                "output_path": None,
                "zip_path": None,
            },
        })


@router.post("/build")
def post_build(req: BuildRequest) -> dict:
    """Start a build job. Returns {job_id} immediately; poll /build/{job_id}/status."""
    job_id = uuid.uuid4().hex[:10]
    _jobs[job_id] = {
        "status": "queued",
        "progress_pct": 0,
        "step": "Queued…",
        "result": None,
    }
    log.info(
        "build start  job=%s  pkg=%s  runs=%d  variants=%d  dry_run=%s  zip=%s",
        job_id, req.pkg_name, len(req.runs),
        len([v for v in req.variants if v.get("enabled")]),
        req.dry_run, req.build_zip,
    )
    t = threading.Thread(target=_run_job, args=(job_id, req), daemon=True)
    t.start()
    return {"job_id": job_id}


@router.get("/build/jobs")
def list_jobs() -> dict:
    """List all known build jobs (for debugging). Must be before /{job_id} route."""
    return {
        "jobs": [
            {
                "job_id": jid,
                "status": j["status"],
                "step": j["step"],
                "progress_pct": j["progress_pct"],
            }
            for jid, j in _jobs.items()
        ]
    }


@router.get("/build/{job_id}/status")
def get_build_status(job_id: str) -> dict:
    """Poll build progress. status: queued | building | done | failed."""
    job = _jobs.get(job_id)
    if not job:
        raise HTTPException(status_code=404, detail=f"Build job not found: {job_id}")
    return {
        "job_id": job_id,
        "status": job["status"],
        "progress_pct": job["progress_pct"],
        "step": job["step"],
        "result": job.get("result"),
    }
