from fastapi import APIRouter
from pydantic import BaseModel
from release_studio.contracts import RunInfo
from release_studio.validator import validate_release

router = APIRouter()


class ValidateRequest(BaseModel):
    runs: list[dict]
    artifacts: dict[str, bool]
    variants: list[str]


@router.post("/validate")
def post_validate(req: ValidateRequest) -> dict:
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
    result = validate_release(selected, req.artifacts, req.variants)
    return {
        "status": result.status,
        "errors": result.errors,
        "warnings": result.warnings,
        "items": [
            {"level": i.level, "title": i.title, "detail": i.detail, "blocking": i.blocking}
            for i in result.items
        ],
    }
