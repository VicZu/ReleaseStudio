from dataclasses import dataclass, field
from typing import Optional


@dataclass
class RunInfo:
    run_id: str
    display_name: str
    image_count: int
    annotation_present: bool
    has_session_json: bool
    frame_index_path: str   # relative to run root


@dataclass
class SkippedRun:
    run_id: str
    reason: str
