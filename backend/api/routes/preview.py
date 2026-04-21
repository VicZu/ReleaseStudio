from fastapi import APIRouter
from pydantic import BaseModel
from release_studio.contracts import RunInfo
from release_studio.preview import get_preview_images, get_preview_modes

router = APIRouter()


class PreviewRequest(BaseModel):
    runs: list[dict]
    sample_size: int = 24
    view_mode: str = "raw"


@router.post("/preview/customer")
def post_preview(req: PreviewRequest) -> dict:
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
    images = get_preview_images(selected, sample_size=req.sample_size, view_mode=req.view_mode)
    modes = get_preview_modes(selected)
    return {"images": images, "available_modes": modes, "count": len(images)}
